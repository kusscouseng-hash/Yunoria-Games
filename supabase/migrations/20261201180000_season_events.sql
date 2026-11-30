-- =============================================================================
-- Yunoria Games – Migration G10: Saison-Events (wiederholen sich jedes Jahr)
--   winter    1. Dez – 6. Jan      halloween 20. Okt – 2. Nov
--   spring   20. Mär – 20. Apr     summer     1. Jul – 31. Aug
-- Fortschritt = Spielminuten im Event-Zeitraum. Drei Stufen:
--   15 Min → 25 XP · 45 Min → 50 XP · 90 Min → 100 XP + Event-Rahmen und -Titel (für immer)
-- Gleiche Termine wie src/lib/events.ts. Event-XP zählen nicht zum Spielzeit-Tageslimit.
-- =============================================================================

create table if not exists public.game_event_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('winter', 'spring', 'summer', 'halloween')),
  season integer not null,
  step integer not null check (step between 1 and 3),
  xp integer not null check (xp >= 0),
  claimed_at timestamptz not null default now(),
  primary key (user_id, event, season, step)
);
alter table public.game_event_claims enable row level security;
drop policy if exists "game_event_claims_select_own" on public.game_event_claims;
create policy "game_event_claims_select_own" on public.game_event_claims for select to authenticated using (user_id = auth.uid());
grant select on public.game_event_claims to authenticated;

-- Laufendes Event (oder keins): Name, Saison (Jahr des Starts), Beginn und Ende
create or replace function public.current_event()
returns table (event text, season integer, starts_at timestamptz, ends_at timestamptz, days_left integer)
language sql stable set search_path = '' as $$
  with d as (select (now() at time zone 'Europe/Berlin')::date as today),
  y as (select extract(year from today)::int as yr, today from d),
  ev as (
    select 'winter' as event, case when extract(month from today) = 1 then yr - 1 else yr end as season,
      make_date(case when extract(month from today) = 1 then yr - 1 else yr end, 12, 1) as s,
      make_date(case when extract(month from today) = 1 then yr else yr + 1 end, 1, 7) as e, today from y
    union all select 'spring', yr, make_date(yr, 3, 20), make_date(yr, 4, 21), today from y
    union all select 'summer', yr, make_date(yr, 7, 1), make_date(yr, 9, 1), today from y
    union all select 'halloween', yr, make_date(yr, 10, 20), make_date(yr, 11, 3), today from y
  )
  select event, season, (s::timestamp at time zone 'Europe/Berlin'), (e::timestamp at time zone 'Europe/Berlin'), (e - today)::int
  from ev where today >= s and today < e limit 1
$$;
grant execute on function public.current_event() to anon, authenticated;

create or replace function public.event_step_goal(p_step integer)
returns integer language sql immutable set search_path = '' as $$ select case p_step when 1 then 15 when 2 then 45 when 3 then 90 else null end $$;
create or replace function public.event_step_xp(p_step integer)
returns integer language sql immutable set search_path = '' as $$ select case p_step when 1 then 25 when 2 then 50 when 3 then 100 else 0 end $$;

-- Eigener Fortschritt im laufenden Event
create or replace function public.event_progress()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ev record;
  mins integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into ev from public.current_event();
  if ev.event is null then return null; end if;
  select count(*)::int into mins from public.game_score_events e
    where e.user_id = uid and e.game = 'arcade' and e.created_at >= ev.starts_at and e.created_at < ev.ends_at;
  return jsonb_build_object('event', ev.event, 'season', ev.season, 'days_left', ev.days_left, 'minutes', mins,
    'steps', (select jsonb_agg(jsonb_build_object('step', s, 'goal', public.event_step_goal(s), 'xp', public.event_step_xp(s),
      'claimed', exists (select 1 from public.game_event_claims c where c.user_id = uid and c.event = ev.event and c.season = ev.season and c.step = s))
      order by s) from generate_series(1, 3) s));
end; $$;
revoke all on function public.event_progress() from public, anon;
grant execute on function public.event_progress() to authenticated;

-- Stufe abholen
create or replace function public.claim_event_step(p_step integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ev record;
  mins integer;
  xp integer := public.event_step_xp(p_step);
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_step is null or p_step not between 1 and 3 then raise exception 'invalid_step' using errcode = 'P0001'; end if;
  select * into ev from public.current_event();
  if ev.event is null then raise exception 'no_event' using errcode = 'P0001'; end if;
  select count(*)::int into mins from public.game_score_events e
    where e.user_id = uid and e.game = 'arcade' and e.created_at >= ev.starts_at and e.created_at < ev.ends_at;
  if mins < public.event_step_goal(p_step) then raise exception 'not_done' using errcode = 'P0001'; end if;
  insert into public.game_event_claims (user_id, event, season, step, xp) values (uid, ev.event, ev.season, p_step, xp)
    on conflict do nothing;
  if not found then return jsonb_build_object('claimed', false, 'xp', 0); end if;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'event', p_step, 0, xp);
  insert into public.game_profiles (user_id, xp) values (uid, xp)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now();
  return jsonb_build_object('claimed', true, 'xp', xp, 'event', ev.event);
end; $$;
revoke all on function public.claim_event_step(integer) from public, anon;
grant execute on function public.claim_event_step(integer) to authenticated;

-- Spielminute: Bonus-XP (Tagesbonus, Aufgaben, Events) zählen nicht zum Tageslimit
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
  select coalesce(sum(e.xp) filter (where e.game = 'arcade'), 0), coalesce(sum(e.xp) filter (where e.game not in ('daily', 'quest', 'event')), 0)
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

-- Event-Rahmen und -Titel: frei, wenn Stufe 3 des Events (in irgendeinem Jahr) abgeholt wurde
create or replace function public.cosmetic_unlocked(p_user uuid, p_kind text, p_id text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  xp bigint := coalesce((select gp.xp from public.game_profiles gp where gp.user_id = p_user), 0);
  b jsonb := public.badge_stats(p_user);
  lvl integer;
  ev text;
begin
  if exists (select 1 from public.profiles p where p.id = p_user and (p.role = 'admin' or coalesce(p.is_owner, false))) then return true; end if;
  ev := case when p_kind = 'frame' then case p_id when 'frost' then 'winter' when 'blossom' then 'spring' when 'sunny' then 'summer' when 'pumpkin' then 'halloween' end
             when p_kind = 'title' then case p_id when 'snowstar' then 'winter' when 'springhunter' then 'spring' when 'summerstar' then 'summer' when 'spooky' then 'halloween' end end;
  if ev is not null then
    return exists (select 1 from public.game_event_claims c where c.user_id = p_user and c.event = ev and c.step = 3);
  end if;
  select coalesce(max(l), 1) into lvl from generate_series(1, 200) l where public.game_xp_for_level(l) <= xp;
  if p_kind = 'frame' then
    return case p_id
      when 'none' then true
      when 'bronze' then lvl >= 5
      when 'silver' then lvl >= 15
      when 'gold' then lvl >= 30
      when 'emerald' then lvl >= 50
      when 'diamond' then lvl >= 75
      when 'rainbow' then lvl >= 100
      when 'flame' then (b->>'best_streak')::int >= 7
      when 'explorer' then (b->>'games')::int >= 25
      else false end;
  elsif p_kind = 'title' then
    return case p_id
      when 'rookie' then true
      when 'player' then lvl >= 5
      when 'pro' then lvl >= 20
      when 'legend' then lvl >= 50
      when 'champion' then lvl >= 100
      when 'explorer' then (b->>'games')::int >= 25
      when 'marathon' then (b->>'minutes')::int >= 600
      when 'critic' then (b->>'ratings')::int >= 25
      when 'collector' then (b->>'favorites')::int >= 20
      when 'onfire' then (b->>'best_streak')::int >= 7
      when 'teamplayer' then (b->>'in_guild')::boolean
      else false end;
  end if;
  return false;
end; $$;
revoke all on function public.cosmetic_unlocked(uuid, text, text) from public, anon, authenticated;
