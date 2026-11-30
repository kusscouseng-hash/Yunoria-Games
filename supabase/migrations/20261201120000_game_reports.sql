-- =============================================================================
-- Yunoria Games – Migration G7: Spiel melden („funktioniert nicht“ usw.)
-- Angemeldete Spieler können ein Spiel mit Grund und kurzer Notiz melden.
-- Pro Konto und Spiel gibt es höchstens eine offene Meldung, höchstens 20 am Tag.
-- Nur Admins sehen die Meldungen (im Admin-Bereich) und können sie erledigen.
-- =============================================================================

create table if not exists public.game_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game_key text not null check (game_key ~ '^[a-z0-9:-]{1,80}$'),
  reason text not null check (reason in ('not_loading', 'broken', 'inappropriate', 'other')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists game_reports_open_once on public.game_reports (user_id, game_key) where resolved_at is null;
create index if not exists game_reports_open_key on public.game_reports (game_key) where resolved_at is null;
alter table public.game_reports enable row level security;
drop policy if exists "game_reports_admin_read" on public.game_reports;
create policy "game_reports_admin_read" on public.game_reports for select to authenticated using (public.is_admin());

-- Spiel melden (eine offene Meldung pro Konto und Spiel wird aktualisiert)
create or replace function public.report_game(p_key text, p_reason text, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  clean text := left(btrim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]]', ' ', 'g')), 300);
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_key is null or p_key !~ '^[a-z0-9:-]{1,80}$' then raise exception 'invalid_key' using errcode = 'P0001'; end if;
  if p_reason not in ('not_loading', 'broken', 'inappropriate', 'other') then raise exception 'invalid_reason' using errcode = 'P0001'; end if;
  if (select count(*) from public.game_reports where user_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into public.game_reports (user_id, game_key, reason, note) values (uid, p_key, p_reason, clean)
    on conflict (user_id, game_key) where resolved_at is null
    do update set reason = excluded.reason, note = excluded.note, created_at = now();
end; $$;
revoke all on function public.report_game(text, text, text) from public, anon;
grant execute on function public.report_game(text, text, text) to authenticated;

-- Übersicht für Admins: offene Meldungen je Spiel
create or replace function public.admin_game_reports()
returns table (game_key text, reports bigint, reasons jsonb, notes text[], last_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select r.game_key, count(*),
      (select jsonb_object_agg(x.reason, x.n) from (
         select r2.reason, count(*) as n from public.game_reports r2
         where r2.game_key = r.game_key and r2.resolved_at is null group by r2.reason) x),
      (array_agg(r.note order by r.created_at desc) filter (where r.note <> ''))[1:5],
      max(r.created_at)
    from public.game_reports r where r.resolved_at is null
    group by r.game_key order by count(*) desc, max(r.created_at) desc limit 200;
end; $$;

-- Meldungen eines Spiels als erledigt markieren
create or replace function public.resolve_game_reports(p_key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.game_reports set resolved_at = now() where game_key = p_key and resolved_at is null;
end; $$;
revoke all on function public.admin_game_reports() from public, anon;
revoke all on function public.resolve_game_reports(text) from public, anon;
grant execute on function public.admin_game_reports() to authenticated;
grant execute on function public.resolve_game_reports(text) to authenticated;
