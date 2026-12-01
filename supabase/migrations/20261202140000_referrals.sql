-- =============================================================================
-- Yunoria Games – Migration G18: Freunde einladen
-- Wer über einen Einladungslink (?ref=Benutzername) kommt und sich NEU registriert, wird dem
-- Einladenden zugeordnet. Sobald der Eingeladene Spiele-Level 10 erreicht, kann der Einladende
-- +50 XP abholen. Schutz gegen Fake-Konten: nur neue Konten (höchstens 7 Tage alt), Level 10 als
-- Hürde, höchstens 10 Belohnungen pro Monat, keine Selbst- und keine Rückwärts-Einladung.
-- Braucht G8 (game_xp_for_level). Wenn G16 (Freunde) da ist, werden beide automatisch Freunde.
-- =============================================================================

create table if not exists public.referrals (
  invitee uuid primary key references auth.users(id) on delete cascade,
  inviter uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz
);
create index if not exists referrals_inviter on public.referrals (inviter, created_at desc);
alter table public.referrals enable row level security;
drop policy if exists "referrals_own" on public.referrals;
create policy "referrals_own" on public.referrals for select to authenticated using (inviter = auth.uid() or invitee = auth.uid());
grant select on public.referrals to authenticated;

-- Eingeladene Person ruft das nach Registrierung/Anmeldung auf (Name kommt aus dem Cookie).
-- Gibt 'ok' oder einen Grund zurück, warum es nicht zählt (kein Fehler – die Anmeldung soll nie scheitern).
create or replace function public.record_referral(p_inviter text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  inv uuid;
begin
  if uid is null then return 'not_signed_in'; end if;
  if exists (select 1 from public.referrals where invitee = uid) then return 'already'; end if;
  if (select created_at from auth.users where id = uid) < now() - interval '7 days' then return 'too_old'; end if;
  select id into inv from public.profiles where lower(username) = lower(trim(coalesce(p_inviter, '')));
  if inv is null then return 'not_found'; end if;
  if inv = uid then return 'self'; end if;
  if exists (select 1 from public.referrals where invitee = inv and inviter = uid) then return 'loop'; end if;
  insert into public.referrals (invitee, inviter) values (uid, inv) on conflict do nothing;
  -- direkt befreundet (nur wenn die Freunde-Tabelle schon existiert)
  if to_regclass('public.friendships') is not null then
    execute 'insert into public.friendships (requester, addressee, status, accepted_at) values ($1, $2, ''accepted'', now()) on conflict do nothing'
      using inv, uid;
  end if;
  return 'ok';
end; $$;
revoke all on function public.record_referral(text) from public, anon;
grant execute on function public.record_referral(text) to authenticated;

-- Übersicht für den Einladenden
create or replace function public.my_referrals()
returns table (username text, avatar_url text, xp integer, joined timestamptz, rewarded boolean, ready boolean)
language sql stable security definer set search_path = '' as $$
  select p.username, p.avatar_url, coalesce(g.xp, 0), r.created_at, r.rewarded_at is not null,
         r.rewarded_at is null and coalesce(g.xp, 0) >= public.game_xp_for_level(10)
  from public.referrals r
  join public.profiles p on p.id = r.invitee
  left join public.game_profiles g on g.user_id = r.invitee
  where r.inviter = auth.uid()
  order by r.created_at desc
  limit 100
$$;
revoke all on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

-- Alle fälligen Belohnungen abholen (je +50 XP, höchstens 10 pro Kalendermonat)
create or replace function public.claim_referral_rewards()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  month0 timestamptz := date_trunc('month', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
  left_this_month integer;
  n integer := 0;
  r record;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('referral_' || uid::text));
  left_this_month := 10 - (select count(*) from public.referrals where inviter = uid and rewarded_at >= month0);
  for r in
    select rf.invitee from public.referrals rf left join public.game_profiles g on g.user_id = rf.invitee
    where rf.inviter = uid and rf.rewarded_at is null and coalesce(g.xp, 0) >= public.game_xp_for_level(10)
    order by rf.created_at
  loop
    exit when n >= left_this_month;
    update public.referrals set rewarded_at = now() where invitee = r.invitee;
    n := n + 1;
  end loop;
  if n > 0 then
    insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'quest', 3, 0, 50 * n);
    insert into public.game_profiles (user_id, xp) values (uid, 50 * n)
      on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now();
  end if;
  return jsonb_build_object('count', n, 'xp', 50 * n, 'limit_reached', left_this_month <= n);
end; $$;
revoke all on function public.claim_referral_rewards() from public, anon;
grant execute on function public.claim_referral_rewards() to authenticated;
