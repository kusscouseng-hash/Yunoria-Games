-- =============================================================================
-- Yunoria Games – Migration G16: Freunde
-- Anfrage per Benutzername, der andere nimmt an (oder lehnt ab). Freunde sehen sich in
-- einer eigenen Wochen-Rangliste und sehen, was der andere gerade spielt.
-- Keine privaten Nachrichten. Grenzen: 100 Freunde, 20 Anfragen pro Tag.
-- =============================================================================

create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee, status);
alter table public.friendships enable row level security;
drop policy if exists "friendships_own" on public.friendships;
create policy "friendships_own" on public.friendships for select to authenticated using (requester = auth.uid() or addressee = auth.uid());
grant select on public.friendships to authenticated;

-- Anfrage schicken (Ergebnis: 'sent', 'accepted' wenn der andere schon angefragt hatte, oder Fehler)
create or replace function public.send_friend_request(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  other uuid;
  f record;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select id into other from public.profiles where lower(username) = lower(btrim(coalesce(p_username, '')));
  if other is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  if other = uid then raise exception 'self' using errcode = 'P0001'; end if;
  select * into f from public.friendships where least(requester, addressee) = least(uid, other) and greatest(requester, addressee) = greatest(uid, other);
  if f.id is not null then
    if f.status = 'accepted' then return 'already'; end if;
    if f.requester = other then
      update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;
      return 'accepted';
    end if;
    return 'sent';
  end if;
  if (select count(*) from public.friendships where (requester = uid or addressee = uid) and status = 'accepted') >= 100 then
    raise exception 'too_many_friends' using errcode = 'P0001';
  end if;
  if (select count(*) from public.friendships where requester = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;
  insert into public.friendships (requester, addressee) values (uid, other);
  return 'sent';
end; $$;
revoke all on function public.send_friend_request(text) from public, anon;
grant execute on function public.send_friend_request(text) to authenticated;

-- Anfrage annehmen oder ablehnen (nur der Empfänger)
create or replace function public.respond_friend_request(p_id bigint, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now() where id = p_id and addressee = auth.uid() and status = 'pending';
  else
    delete from public.friendships where id = p_id and addressee = auth.uid() and status = 'pending';
  end if;
end; $$;
revoke all on function public.respond_friend_request(bigint, boolean) from public, anon;
grant execute on function public.respond_friend_request(bigint, boolean) to authenticated;

-- Freund entfernen oder eigene Anfrage zurückziehen
create or replace function public.remove_friend(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  delete from public.friendships
    where least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user);
end; $$;
revoke all on function public.remove_friend(uuid) from public, anon;
grant execute on function public.remove_friend(uuid) to authenticated;

-- Beziehung zu einem anderen Spieler: none | pending_out | pending_in | friends
create or replace function public.friend_status(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when f.status = 'accepted' then 'friends' when f.requester = auth.uid() then 'pending_out' else 'pending_in' end
    from public.friendships f
    where least(f.requester, f.addressee) = least(auth.uid(), p_user) and greatest(f.requester, f.addressee) = greatest(auth.uid(), p_user)
  ), 'none')
$$;
revoke all on function public.friend_status(uuid) from public, anon;
grant execute on function public.friend_status(uuid) to authenticated;

-- Freunde (inkl. mir selbst) mit Wochen-XP und zuletzt gespieltem Spiel; dazu offene Anfragen
create or replace function public.my_friends()
returns table (
  kind text, request_id bigint, user_id uuid, username text, avatar_url text, xp integer, frame text,
  week_xp bigint, last_game text, last_played timestamptz
)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id),
  ws as (select public.quest_week_start() as t),
  rel as (
    select 'friend'::text as kind, f.id as request_id, case when f.requester = me.id then f.addressee else f.requester end as uid
    from public.friendships f, me where f.status = 'accepted' and (f.requester = me.id or f.addressee = me.id)
    union all select 'me', null, me.id from me
    union all select 'incoming', f.id, f.requester from public.friendships f, me where f.status = 'pending' and f.addressee = me.id
    union all select 'outgoing', f.id, f.addressee from public.friendships f, me where f.status = 'pending' and f.requester = me.id
  )
  select rel.kind, rel.request_id, p.id, p.username, p.avatar_url,
    coalesce(gp.xp, 0), coalesce(gp.frame, 'none'),
    case when rel.kind in ('friend', 'me') then coalesce((select sum(e.xp) from public.game_score_events e, ws where e.user_id = p.id and e.created_at >= ws.t), 0) else 0 end,
    case when rel.kind in ('friend', 'me') then r.game_key end,
    case when rel.kind in ('friend', 'me') then r.played_at end
  from rel
  join public.profiles p on p.id = rel.uid
  left join public.game_profiles gp on gp.user_id = p.id
  left join lateral (select gr.game_key, gr.played_at from public.game_recent gr where gr.user_id = p.id order by gr.played_at desc limit 1) r on true
$$;
revoke all on function public.my_friends() from public, anon;
grant execute on function public.my_friends() to authenticated;
