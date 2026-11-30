-- =============================================================================
-- Yunoria Games – Migration G12: Gilden-Chat (gemeinsam mit Yunoria Scans nutzbar)
-- Sicherheitsregeln (viele junge Spieler):
--   * nur Text (max. 300 Zeichen), keine Bilder/Dateien
--   * keine Links, E-Mail-Adressen, Telefonnummern oder Messenger-Namen (kein „Weglocken“)
--   * Schimpfwort-Filter, Tempo-Limit (höchstens 5 Nachrichten in 30 Sekunden)
--   * nur Mitglieder lesen und schreiben; keine privaten Nachrichten
--   * Melden; Löschen durch Schreiber, Anführer, Offiziere und Admins
--   * es bleiben nur die letzten 300 Nachrichten pro Gruppe gespeichert
-- =============================================================================

create table if not exists public.guild_messages (
  id bigint generated always as identity primary key,
  guild_id uuid not null references public.guilds(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists guild_messages_guild_id on public.guild_messages (guild_id, id desc);
alter table public.guild_messages enable row level security;
drop policy if exists "guild_messages_members_read" on public.guild_messages;
create policy "guild_messages_members_read" on public.guild_messages for select to authenticated
  using (deleted_at is null and exists (select 1 from public.guild_members m where m.guild_id = guild_messages.guild_id and m.user_id = auth.uid()));
grant select on public.guild_messages to authenticated;

create table if not exists public.guild_message_reports (
  message_id bigint not null references public.guild_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.guild_message_reports enable row level security;

-- Prüft eine Nachricht: Rückgabe = Grund der Ablehnung oder null (ok)
create or replace function public.guild_message_problem(p_body text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  t text := lower(p_body);
  squeezed text := regexp_replace(lower(p_body), '[^a-z0-9äöüßéèêáàâíóôúñç]+', '', 'g');
begin
  -- Links und Adressen (auch „punkt com“, „dot com“)
  if t ~ '(https?://|www\.|[a-z0-9-]+\.(com|de|net|org|io|gg|me|tv|ly|app|co|at|ch|fr|es|pt|br|info|xyz)\M|\m(dot|punkt|ponto|punto|point) ?(com|de|net|org)\M)' then return 'link'; end if;
  -- E-Mail-Adressen
  if t ~ '[a-z0-9._%+-]+ ?(@|\(at\)|\[at\]) ?[a-z0-9.-]+' then return 'contact'; end if;
  -- Telefonnummern: beginnen mit + oder 0 (auch mit Leerzeichen/Strichen) oder 10+ Ziffern am Stück.
  -- Punktestände wie „1250000 Punkte“ bleiben erlaubt.
  if t ~ '(\+|(^|[^0-9])0)[0-9][0-9 ./()-]{6,}[0-9]' or t ~ '[0-9]{10,}' then return 'contact'; end if;
  -- Messenger und soziale Netzwerke
  if t ~ '\m(whatsapp|whats app|wa\.me|telegram|discord|snapchat|snap|insta|instagram|tiktok|kik|skype|facetime|dm me|add me|schreib mir privat|privat schreiben|mi número|meu número|mon numéro|meine nummer|handynummer|wo wohnst du|where do you live|dónde vives|onde você mora|où habites)\M' then return 'contact'; end if;
  -- Schimpfwörter (Auswahl, Deutsch/Englisch/Spanisch/Portugiesisch/Französisch)
  if t ~ '\m(fuck\w*|f\*ck|shit\w*|bitch\w*|bastard\w*|asshole|pussy|cunt|whore|slut|retard\w*|nigg\w*|fag\w*|hurensohn\w*|hure|wichser|fotze|arschloch|missgeburt|spast\w*|behindert|schlampe|nazi\w*|puta\w*|puto|pendejo|cabr[oó]n|mierda|gilipollas|idiota|caralho|porra|merda|viado|fdp|vadia|putain|merde|connard|salope|encul\w*|pute|batard)\M' then return 'bad_word'; end if;
  if squeezed ~ '(hurensohn|fuck|nigger|arschloch|motherfucker)' then return 'bad_word'; end if;
  return null;
end; $$;

-- Nachricht senden
create or replace function public.send_guild_message(p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  gid uuid;
  clean text := btrim(regexp_replace(regexp_replace(coalesce(p_body, ''), '[[:cntrl:]]', ' ', 'g'), '\s+', ' ', 'g'));
  problem text;
  new_id bigint;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select guild_id into gid from public.guild_members where user_id = uid;
  if gid is null then raise exception 'no_guild' using errcode = 'P0001'; end if;
  if char_length(clean) < 1 then raise exception 'empty' using errcode = 'P0001'; end if;
  if char_length(clean) > 300 then raise exception 'too_long' using errcode = 'P0001'; end if;
  problem := public.guild_message_problem(clean);
  if problem is not null then raise exception '%', problem using errcode = 'P0001'; end if;
  if (select count(*) from public.guild_messages where user_id = uid and created_at > now() - interval '30 seconds') >= 5 then
    raise exception 'too_fast' using errcode = 'P0001';
  end if;
  insert into public.guild_messages (guild_id, user_id, body) values (gid, uid, clean) returning id into new_id;
  -- nur die letzten 300 behalten
  delete from public.guild_messages where guild_id = gid and id < (
    select min(id) from (select id from public.guild_messages where guild_id = gid order by id desc limit 300) x);
  return jsonb_build_object('id', new_id);
end; $$;
revoke all on function public.send_guild_message(text) from public, anon;
grant execute on function public.send_guild_message(text) to authenticated;

-- Nachrichten lesen (neueste zuerst; mit after_id nur neuere) – mit Name und Bild
create or replace function public.guild_chat(p_after bigint default 0, p_limit integer default 60)
returns table (id bigint, user_id uuid, username text, avatar_url text, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select gm.id, gm.user_id, p.username, p.avatar_url, gm.body, gm.created_at
  from public.guild_messages gm join public.profiles p on p.id = gm.user_id
  where gm.deleted_at is null
    and gm.guild_id = (select guild_id from public.guild_members where user_id = auth.uid())
    and gm.id > coalesce(p_after, 0)
  order by gm.id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 100)
$$;
revoke all on function public.guild_chat(bigint, integer) from public, anon;
grant execute on function public.guild_chat(bigint, integer) to authenticated;

-- Löschen: eigene Nachricht, als Anführer/Offizier in der eigenen Gruppe, oder als Admin
create or replace function public.delete_guild_message(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  msg record;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into msg from public.guild_messages where id = p_id and deleted_at is null;
  if msg.id is null then return; end if;
  if msg.user_id = uid
     or public.is_admin()
     or exists (select 1 from public.guild_members m where m.guild_id = msg.guild_id and m.user_id = uid and m.role in ('leader', 'officer')) then
    update public.guild_messages set deleted_at = now() where id = p_id;
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;
end; $$;
revoke all on function public.delete_guild_message(bigint) from public, anon;
grant execute on function public.delete_guild_message(bigint) to authenticated;

-- Melden (nur Nachrichten der eigenen Gruppe)
create or replace function public.report_guild_message(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not exists (select 1 from public.guild_messages gm join public.guild_members m on m.guild_id = gm.guild_id
                 where gm.id = p_id and m.user_id = uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.guild_message_reports (message_id, user_id) values (p_id, uid) on conflict do nothing;
end; $$;
revoke all on function public.report_guild_message(bigint) from public, anon;
grant execute on function public.report_guild_message(bigint) to authenticated;

-- Für Admins: gemeldete Nachrichten
create or replace function public.admin_chat_reports()
returns table (id bigint, guild_tag text, username text, body text, created_at timestamptz, reports bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select gm.id, g.tag, p.username, gm.body, gm.created_at, count(r.user_id)
    from public.guild_message_reports r
    join public.guild_messages gm on gm.id = r.message_id and gm.deleted_at is null
    join public.guilds g on g.id = gm.guild_id
    join public.profiles p on p.id = gm.user_id
    group by gm.id, g.tag, p.username, gm.body, gm.created_at
    order by count(r.user_id) desc, gm.created_at desc limit 100;
end; $$;
-- Admin: Meldungen einer Nachricht verwerfen (Nachricht bleibt)
create or replace function public.dismiss_chat_reports(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.guild_message_reports where message_id = p_id;
end; $$;
revoke all on function public.admin_chat_reports() from public, anon;
revoke all on function public.dismiss_chat_reports(bigint) from public, anon;
grant execute on function public.admin_chat_reports(), public.dismiss_chat_reports(bigint) to authenticated;
