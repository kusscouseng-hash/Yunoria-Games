-- =============================================================================
-- Yunoria Games – Migration G6: Wochen-Aufgaben
-- Fünf Aufgaben pro Woche (Mo 00:00 bis So 23:59, deutsche Zeit). Der Fortschritt
-- wird aus vorhandenen Daten berechnet (zuletzt gespielt, Spielminuten, Tagesbonus,
-- Bewertungen, Favoriten). Ist eine Aufgabe geschafft, holt man die XP einmal ab.
-- Aufgaben-XP zählen zur Rangliste, aber nicht zum täglichen Spielzeit-Limit.
-- =============================================================================

create table if not exists public.game_quest_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  quest text not null,
  xp integer not null check (xp >= 0),
  claimed_at timestamptz not null default now(),
  primary key (user_id, week_start, quest)
);
alter table public.game_quest_claims enable row level security;
drop policy if exists "game_quest_claims_select_own" on public.game_quest_claims;
create policy "game_quest_claims_select_own" on public.game_quest_claims for select to authenticated using (user_id = auth.uid());

-- Beginn der aktuellen Woche (Montag 00:00 deutsche Zeit)
create or replace function public.quest_week_start()
returns timestamptz language sql stable set search_path = '' as $$
  select (date_trunc('week', now() at time zone 'Europe/Berlin')) at time zone 'Europe/Berlin'
$$;

-- Aufgaben mit Ziel, Belohnung und Fortschritt eines Nutzers in der aktuellen Woche
create or replace function public.quest_progress(p_user uuid)
returns table (quest text, goal integer, xp integer, progress integer)
language sql stable security definer set search_path = '' as $$
  with ws as (select public.quest_week_start() as t)
  select * from (values
    ('explore',  5, 40, (select count(*)::int from public.game_recent r, ws where r.user_id = p_user and r.played_at >= ws.t)),
    ('minutes', 30, 40, (select count(*)::int from public.game_score_events e, ws where e.user_id = p_user and e.game = 'arcade' and e.created_at >= ws.t)),
    ('daily',    3, 30, (select count(*)::int from public.game_score_events e, ws where e.user_id = p_user and e.game = 'daily' and e.created_at >= ws.t)),
    ('rate',     3, 20, (select count(*)::int from public.game_ratings g, ws where g.user_id = p_user and g.created_at >= ws.t)),
    ('favorite', 2, 15, (select count(*)::int from public.game_favorites f, ws where f.user_id = p_user and f.created_at >= ws.t))
  ) as q(quest, goal, xp, progress)
$$;
revoke all on function public.quest_progress(uuid) from public, anon, authenticated;

-- Eigene Aufgaben dieser Woche (für die Karte auf der Seite)
create or replace function public.weekly_quests()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws timestamptz := public.quest_week_start();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  return jsonb_build_object(
    'ends_at', ws + interval '7 days',
    'hours_left', greatest(1, ceil(extract(epoch from (ws + interval '7 days' - now())) / 3600))::int,
    'quests', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.quest, 'goal', p.goal, 'xp', p.xp, 'progress', least(p.progress, p.goal),
        'claimed', exists (select 1 from public.game_quest_claims c
                           where c.user_id = uid and c.week_start = (ws at time zone 'Europe/Berlin')::date and c.quest = p.quest)
      ) order by p.xp desc, p.quest), '[]'::jsonb)
      from public.quest_progress(uid) p
    )
  );
end; $$;
revoke all on function public.weekly_quests() from public, anon;
grant execute on function public.weekly_quests() to authenticated;

-- Belohnung abholen: nur wenn geschafft und diese Woche noch nicht abgeholt
create or replace function public.claim_weekly_quest(p_quest text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws timestamptz := public.quest_week_start();
  wk date := (public.quest_week_start() at time zone 'Europe/Berlin')::date;
  p record;
  new_xp integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into p from public.quest_progress(uid) q where q.quest = p_quest;
  if not found then raise exception 'invalid_quest' using errcode = 'P0001'; end if;
  if p.progress < p.goal then raise exception 'not_done' using errcode = 'P0001'; end if;
  insert into public.game_quest_claims (user_id, week_start, quest, xp) values (uid, wk, p.quest, p.xp)
    on conflict do nothing;
  if not found then
    return jsonb_build_object('claimed', false, 'xp', 0);
  end if;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'quest', 0, 0, p.xp);
  insert into public.game_profiles (user_id, xp) values (uid, p.xp)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now()
    returning public.game_profiles.xp into new_xp;
  return jsonb_build_object('claimed', true, 'xp', p.xp, 'total_xp', new_xp);
end; $$;
revoke all on function public.claim_weekly_quest(text) from public, anon;
grant execute on function public.claim_weekly_quest(text) to authenticated;

-- Spielminute: wie bisher, aber Bonus-XP (Tagesbonus, Aufgaben) zählen nicht zum Tageslimit
create or replace function public.claim_arcade_minute()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  day_start timestamptz := (date_trunc('day', now() at time zone 'Europe/Berlin')) at time zone 'Europe/Berlin';
  last_at timestamptz;
  arcade_today integer;
  total_today integer;
  xp integer;
  new_xp integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select max(created_at) into last_at from public.game_score_events where user_id = uid and game = 'arcade';
  if last_at is not null and last_at > now() - interval '55 seconds' then
    raise exception 'too_fast' using errcode = 'P0001';
  end if;
  select coalesce(sum(e.xp) filter (where e.game = 'arcade'), 0), coalesce(sum(e.xp) filter (where e.game not in ('daily', 'quest')), 0)
    into arcade_today, total_today
    from public.game_score_events e where e.user_id = uid and e.created_at >= day_start;
  xp := greatest(0, least(4, public.arcade_daily_xp_cap() - arcade_today, public.game_daily_xp_cap() - total_today));
  if xp = 0 then
    return jsonb_build_object('xp', 0, 'today_arcade', arcade_today, 'cap', public.arcade_daily_xp_cap(), 'capped', true);
  end if;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'arcade', 0, 60000, xp);
  insert into public.game_profiles (user_id, xp) values (uid, xp)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now()
    returning public.game_profiles.xp into new_xp;
  return jsonb_build_object('xp', xp, 'total_xp', new_xp, 'today_arcade', arcade_today + xp,
    'cap', public.arcade_daily_xp_cap(), 'capped', arcade_today + xp >= public.arcade_daily_xp_cap());
end;
$$;
revoke all on function public.claim_arcade_minute() from public, anon;
grant execute on function public.claim_arcade_minute() to authenticated;
