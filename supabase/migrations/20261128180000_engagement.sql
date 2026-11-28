-- =============================================================================
-- Yunoria Games – Migration G5: Favoriten, Bewertungen, Spielstatistik,
-- tägliche Belohnung (Serie) und Gilde der Woche.
-- Spiel-Schlüssel = Spiel-ID aus der Adresse /arcade/<id> (klein geschrieben).
-- =============================================================================

-- ---------------------------------------------------------------- Favoriten
create table if not exists public.game_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_key text not null check (game_key ~ '^[a-z0-9:-]{1,80}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, game_key)
);
create index if not exists game_favorites_user_time on public.game_favorites (user_id, created_at desc);
alter table public.game_favorites enable row level security;
drop policy if exists "game_favorites_select_own" on public.game_favorites;
create policy "game_favorites_select_own" on public.game_favorites for select to authenticated using (user_id = auth.uid());

-- Favorit an/aus – gibt zurück, ob das Spiel danach Favorit ist (höchstens 500 je Konto)
create or replace function public.toggle_favorite(p_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_key is null or p_key !~ '^[a-z0-9:-]{1,80}$' then raise exception 'invalid_key' using errcode = 'P0001'; end if;
  delete from public.game_favorites where user_id = uid and game_key = p_key;
  if found then return false; end if;
  if (select count(*) from public.game_favorites where user_id = uid) >= 500 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into public.game_favorites (user_id, game_key) values (uid, p_key);
  return true;
end; $$;
revoke all on function public.toggle_favorite(text) from public, anon;
grant execute on function public.toggle_favorite(text) to authenticated;

-- --------------------------------------------------------------- Bewertungen
create table if not exists public.game_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_key text not null check (game_key ~ '^[a-z0-9:-]{1,80}$'),
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (user_id, game_key)
);
create index if not exists game_ratings_key on public.game_ratings (game_key);
alter table public.game_ratings enable row level security;
drop policy if exists "game_ratings_select_own" on public.game_ratings;
create policy "game_ratings_select_own" on public.game_ratings for select to authenticated using (user_id = auth.uid());

-- Daumen hoch (1), runter (-1) oder zurücknehmen (0)
create or replace function public.rate_game(p_key text, p_value integer)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_key is null or p_key !~ '^[a-z0-9:-]{1,80}$' then raise exception 'invalid_key' using errcode = 'P0001'; end if;
  if p_value = 0 then
    delete from public.game_ratings where user_id = uid and game_key = p_key;
  elsif p_value in (-1, 1) then
    insert into public.game_ratings (user_id, game_key, value) values (uid, p_key, p_value)
      on conflict (user_id, game_key) do update set value = excluded.value, created_at = now();
  else
    raise exception 'invalid_value' using errcode = 'P0001';
  end if;
end; $$;
revoke all on function public.rate_game(text, integer) from public, anon;
grant execute on function public.rate_game(text, integer) to authenticated;

-- Zahlen zu einem Spiel (für alle sichtbar, nur Summen)
create or replace function public.game_rating(p_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'up', count(*) filter (where value = 1),
    'down', count(*) filter (where value = -1),
    'mine', coalesce((select r.value from public.game_ratings r where r.user_id = auth.uid() and r.game_key = p_key), 0)
  ) from public.game_ratings where game_key = p_key
$$;
grant execute on function public.game_rating(text) to anon, authenticated;

-- Bestbewertete Spiele (mindestens 3 Stimmen)
create or replace function public.top_rated_games(p_limit integer default 20)
returns table (game_key text, up bigint, down bigint)
language sql stable security definer set search_path = '' as $$
  select game_key, count(*) filter (where value = 1), count(*) filter (where value = -1)
  from public.game_ratings group by game_key
  having count(*) >= 3 and count(*) filter (where value = 1) > count(*) filter (where value = -1)
  order by (count(*) filter (where value = 1))::numeric / count(*) desc, count(*) desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
grant execute on function public.top_rated_games(integer) to anon, authenticated;

-- ---------------------------------------------------------- Spielstatistik
create table if not exists public.game_play_stats (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_key text not null check (game_key ~ '^[a-z0-9:-]{1,80}$'),
  minutes integer not null default 0,
  last_played timestamptz not null default now(),
  primary key (user_id, game_key)
);
alter table public.game_play_stats enable row level security;
drop policy if exists "game_play_stats_select_own" on public.game_play_stats;
create policy "game_play_stats_select_own" on public.game_play_stats for select to authenticated using (user_id = auth.uid());

-- Eine Spielminute melden (die Seite ruft das höchstens einmal pro Minute auf)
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

  select coalesce(sum(e.xp) filter (where e.game = 'arcade'), 0), coalesce(sum(e.xp) filter (where e.game <> 'daily'), 0)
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


-- Spielminute mit Spielname: XP wie oben + Statistik je Spiel (für Abzeichen)
create or replace function public.claim_arcade_minute(p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  r := public.claim_arcade_minute();
  if p_key ~ '^[a-z0-9:-]{1,80}$' then
    insert into public.game_play_stats (user_id, game_key, minutes) values (auth.uid(), p_key, 1)
      on conflict (user_id, game_key) do update set minutes = public.game_play_stats.minutes + 1, last_played = now();
  end if;
  return r;
end; $$;
revoke all on function public.claim_arcade_minute(text) from public, anon;
grant execute on function public.claim_arcade_minute(text) to authenticated;

-- ------------------------------------------------- Tägliche Belohnung (Serie)
create table if not exists public.game_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current integer not null default 0,
  best integer not null default 0,
  last_day date
);
alter table public.game_streaks enable row level security;
drop policy if exists "game_streaks_select_own" on public.game_streaks;
create policy "game_streaks_select_own" on public.game_streaks for select to authenticated using (user_id = auth.uid());

-- Bonus abholen: einmal pro Tag (deutsche Zeit). Serie wächst, wenn man gestern auch da war.
-- XP: 10 am ersten Tag, +5 pro Serientag, höchstens 50. Zählt nicht zum Spielzeit-Tageslimit.
create or replace function public.claim_daily_bonus()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Europe/Berlin')::date;
  s record;
  cur integer;
  xp integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into s from public.game_streaks where user_id = uid for update;
  if s.last_day = today then
    return jsonb_build_object('claimed', false, 'streak', s.current, 'best', s.best, 'xp', 0);
  end if;
  cur := case when s.last_day = today - 1 then s.current + 1 else 1 end;
  xp := least(50, 5 + 5 * cur);
  insert into public.game_streaks (user_id, current, best, last_day) values (uid, cur, cur, today)
    on conflict (user_id) do update set current = cur, best = greatest(public.game_streaks.best, cur), last_day = today;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'daily', cur, 0, xp);
  insert into public.game_profiles (user_id, xp) values (uid, xp)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now();
  return jsonb_build_object('claimed', true, 'streak', cur, 'best', greatest(coalesce(s.best, 0), cur), 'xp', xp);
end; $$;
revoke all on function public.claim_daily_bonus() from public, anon;
grant execute on function public.claim_daily_bonus() to authenticated;

-- ------------------------------------------------------------ Abzeichen-Werte
-- Nur Zahlen (keine Spielnamen) – damit Abzeichen auch im öffentlichen Profil erscheinen können
create or replace function public.badge_stats(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'games', (select count(*) from public.game_play_stats where user_id = p_user),
    'minutes', coalesce((select sum(minutes) from public.game_play_stats where user_id = p_user), 0),
    'best_streak', coalesce((select best from public.game_streaks where user_id = p_user), 0),
    'favorites', (select count(*) from public.game_favorites where user_id = p_user),
    'ratings', (select count(*) from public.game_ratings where user_id = p_user),
    'in_guild', exists (select 1 from public.guild_members where user_id = p_user)
  )
$$;
grant execute on function public.badge_stats(uuid) to anon, authenticated;

-- ------------------------------------------------------------ Gilde der Woche
-- Gewinner der letzten abgeschlossenen Woche (Mo–So, deutsche Zeit) nach Spiele-XP
create or replace function public.game_guild_of_week()
returns table (guild_id uuid, name text, tag text, color text, image_url text, xp bigint, week_start date)
language sql stable security definer set search_path = '' as $$
  with w as (
    select (date_trunc('week', now() at time zone 'Europe/Berlin') - interval '7 days') as s,
           date_trunc('week', now() at time zone 'Europe/Berlin') as e
  ),
  pts as (
    select m.guild_id, coalesce(sum(ev.xp), 0)::bigint as xp
    from public.guild_members m
    join public.game_score_events ev on ev.user_id = m.user_id
    where ev.created_at >= ((select s from w) at time zone 'Europe/Berlin')
      and ev.created_at < ((select e from w) at time zone 'Europe/Berlin')
    group by m.guild_id
  )
  select g.id, g.name, g.tag, g.color::text, g.image_url, pts.xp, (select s from w)::date
  from pts join public.guilds g on g.id = pts.guild_id
  where pts.xp > 0
  order by pts.xp desc, g.name
  limit 1
$$;
grant execute on function public.game_guild_of_week() to anon, authenticated;
