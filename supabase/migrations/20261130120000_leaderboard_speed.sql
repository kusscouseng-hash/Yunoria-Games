-- Ranglisten schneller machen.
-- Vorher lief für jeden Spieler/jede Gilde eine eigene Summen-Abfrage über alle Ereignisse
-- (bei Woche/Monat sehr langsam). Jetzt werden die Ereignisse im Zeitraum einmal
-- zusammengefasst und dann per Join zugeordnet. Ergebnis und Spalten bleiben gleich.

-- Index auf den Zeitpunkt, damit der Zeitraum-Filter (created_at >= …) schnell greift
create index if not exists game_score_events_created_idx on public.game_score_events (created_at);

create or replace function public.game_leaderboard(p_period text default 'weekly', p_limit integer default 50)
returns table (place bigint, user_id uuid, username text, avatar_url text, role text, rank_system text, total_xp integer, xp bigint)
language sql stable security definer set search_path = '' as $$
  with since as (select public.leaderboard_since(p_period) as t),
  ev as (
    select e.user_id, sum(e.xp)::bigint as xp
    from public.game_score_events e, since
    where since.t is not null and e.created_at >= since.t
    group by e.user_id
  ),
  sc as (
    select gp.user_id,
      case when since.t is null then gp.xp::bigint else coalesce(ev.xp, 0) end as xp
    from public.game_profiles gp
    cross join since
    left join ev on ev.user_id = gp.user_id
  )
  select rank() over (order by sc.xp desc), p.id, p.username, p.avatar_url, p.role::text, gp.rank_system, gp.xp, sc.xp
  from sc join public.game_profiles gp on gp.user_id = sc.user_id join public.profiles p on p.id = sc.user_id
  where sc.xp > 0
  order by sc.xp desc, p.username
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

-- Gilden-Turnier: gleiche Umstellung wie oben
create or replace function public.game_guild_leaderboard(p_period text default 'weekly', p_limit integer default 50)
returns table (place bigint, guild_id uuid, name text, tag text, color text, image_url text, members bigint, xp bigint)
language sql stable security definer set search_path = '' as $$
  with since as (select public.leaderboard_since(p_period) as t),
  ev as (
    select e.user_id, sum(e.xp)::bigint as xp
    from public.game_score_events e, since
    where since.t is not null and e.created_at >= since.t
    group by e.user_id
  ),
  pts as (
    select m.guild_id, count(distinct m.user_id) as members,
      coalesce(sum(case when since.t is null then gp.xp else coalesce(ev.xp, 0) end), 0)::bigint as xp
    from public.guild_members m
    cross join since
    left join public.game_profiles gp on gp.user_id = m.user_id
    left join ev on ev.user_id = m.user_id
    group by m.guild_id
  )
  select rank() over (order by pts.xp desc), g.id, g.name, g.tag, g.color::text, g.image_url, pts.members, pts.xp
  from pts join public.guilds g on g.id = pts.guild_id
  where pts.xp > 0
  order by pts.xp desc, g.name
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;
