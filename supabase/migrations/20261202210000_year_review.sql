-- =============================================================================
-- Yunoria Games – Migration G25: Jahresrückblick („Yunoria Wrapped“)
-- Eigene Zahlen eines Jahres: Spielminuten, XP, aktive Tage, bester Tag, Monate, Tageszeit,
-- Lieblingsspiele, Serie, Wochen-Champion, Freunde, Gilde, „mehr als X % der Spieler“.
-- Für ein Teilen-Bild gibt man den Rückblick selbst frei (sonst sieht ihn niemand anderes).
-- Braucht G6–G20.
-- =============================================================================

create table if not exists public.game_wrapped_shares (
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null check (year between 2026 and 2100),
  created_at timestamptz not null default now(),
  primary key (user_id, year)
);
alter table public.game_wrapped_shares enable row level security;

create or replace function public.year_review_data(p_user uuid, p_year integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  y0 timestamptz := make_timestamptz(p_year, 1, 1, 0, 0, 0, 'Europe/Berlin');
  y1 timestamptz := make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'Europe/Berlin');
  mins integer;
  res jsonb;
begin
  select count(*)::int into mins from public.game_score_events where user_id = p_user and game = 'arcade' and created_at >= y0 and created_at < y1;
  with ev as (
    select e.*, (e.created_at at time zone 'Europe/Berlin') as lt from public.game_score_events e
    where e.user_id = p_user and e.created_at >= y0 and e.created_at < y1
  ), arc as (select * from ev where game = 'arcade'),
  per_user as (
    select user_id, count(*) as m from public.game_score_events where game = 'arcade' and created_at >= y0 and created_at < y1 group by user_id
  )
  select jsonb_build_object(
    'year', p_year,
    'minutes', mins,
    'xp', coalesce((select sum(xp) from ev), 0),
    'days', (select count(distinct lt::date) from ev),
    'best_day', (select jsonb_build_object('day', d, 'minutes', n) from (select lt::date as d, count(*) as n from arc group by 1 order by 2 desc, 1 limit 1) x),
    'months', (select jsonb_agg(coalesce((select count(*) from arc where extract(month from lt) = m), 0) order by m) from generate_series(1, 12) m),
    'daypart', (select case when h < 6 then 'night' when h < 12 then 'morning' when h < 18 then 'afternoon' else 'evening' end
                from (select extract(hour from lt)::int as h, count(*) from arc group by 1 order by 2 desc limit 1) x),
    'weekday', (select extract(isodow from lt)::int from arc group by 1 order by count(*) desc limit 1),
    'games', coalesce((select jsonb_agg(jsonb_build_object('key', game_key, 'minutes', minutes) order by minutes desc)
                       from (select game_key, minutes from public.game_play_stats where user_id = p_user and last_played >= y0 and last_played < y1
                             order by minutes desc limit 5) g), '[]'::jsonb),
    'games_count', (select count(*) from public.game_play_stats where user_id = p_user and last_played >= y0 and last_played < y1),
    'streak_best', coalesce((select best from public.game_streaks where user_id = p_user), 0),
    'champion_weeks', (select count(*) from public.game_week_champions where user_id = p_user and week_start >= y0::date and week_start < y1::date),
    'friends', (select count(*) from public.friendships where status = 'accepted' and (requester = p_user or addressee = p_user)),
    'guild', (select jsonb_build_object('name', g.name, 'tag', g.tag) from public.guild_members m join public.guilds g on g.id = m.guild_id where m.user_id = p_user),
    'total_xp', coalesce((select xp from public.game_profiles where user_id = p_user), 0),
    'better_than', case when mins = 0 then 0
      else round(100.0 * (select count(*) from per_user where m < mins) / greatest(1, (select count(*) from per_user)))::int end
  ) into res;
  return res;
end; $$;
revoke all on function public.year_review_data(uuid, integer) from public, anon, authenticated;

-- Eigener Rückblick
create or replace function public.year_review(p_year integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_year not between 2026 and 2100 then raise exception 'invalid' using errcode = 'P0001'; end if;
  return public.year_review_data(auth.uid(), p_year)
    || jsonb_build_object('shared', exists (select 1 from public.game_wrapped_shares where user_id = auth.uid() and year = p_year));
end; $$;
revoke all on function public.year_review(integer) from public, anon;
grant execute on function public.year_review(integer) to authenticated;

-- Zum Teilen freigeben
create or replace function public.share_year_review(p_year integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_year not between 2026 and 2100 then raise exception 'invalid' using errcode = 'P0001'; end if;
  insert into public.game_wrapped_shares (user_id, year) values (auth.uid(), p_year) on conflict do nothing;
end; $$;
revoke all on function public.share_year_review(integer) from public, anon;
grant execute on function public.share_year_review(integer) to authenticated;

-- Für das Teilen-Bild: nur freigegebene Rückblicke, nur wenige Zahlen
create or replace function public.year_review_shared(p_username text, p_year integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid; d jsonb;
begin
  select p.id into uid from public.profiles p where p.username = p_username;
  if uid is null or not exists (select 1 from public.game_wrapped_shares where user_id = uid and year = p_year) then return null; end if;
  d := public.year_review_data(uid, p_year);
  return jsonb_build_object('minutes', d->'minutes', 'days', d->'days', 'games_count', d->'games_count', 'top_game', d->'games'->0->'key',
    'better_than', d->'better_than', 'champion_weeks', d->'champion_weeks', 'total_xp', d->'total_xp', 'streak_best', d->'streak_best');
end; $$;
grant execute on function public.year_review_shared(text, integer) to anon, authenticated;
