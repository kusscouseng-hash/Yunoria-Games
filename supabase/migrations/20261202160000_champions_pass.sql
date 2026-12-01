-- =============================================================================
-- Yunoria Games – Migration G20: Wochen-Champions und kostenloser Saison-Pass
--
-- Wochen-Champions: Die Top 10 der Wochenrangliste (XP von Montag bis Sonntag) bekommen ein
-- Abzeichen, Coins (Platz 1: 300, Platz 2–3: 200, Platz 4–10: 100) und den Hintergrund „Champion“.
-- Die Vorwoche wird beim ersten Aufruf der neuen Woche ausgewertet.
--
-- Saison-Pass: kostenlos, eine Saison = ein Vierteljahr. Jede XP in der Saison zählt,
-- alle 150 XP eine Stufe, 30 Stufen. Belohnungen: Coins und drei besondere Avatar-Teile,
-- die man nicht kaufen kann (Pixel-Brille, Krone, Hintergrund „Kosmos“).
-- Braucht G6 (quest_week_start) und G19 (Coins/Shop).
-- =============================================================================

-- ------------------------------------------------------------ Wochen-Champions
create table if not exists public.game_week_champions (
  week_start date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  place integer not null check (place between 1 and 10),
  xp integer not null,
  coins integer not null,
  primary key (week_start, user_id)
);
create index if not exists game_week_champions_user on public.game_week_champions (user_id);
alter table public.game_week_champions enable row level security;
drop policy if exists "game_week_champions_read" on public.game_week_champions;
create policy "game_week_champions_read" on public.game_week_champions for select to anon, authenticated using (true);
grant select on public.game_week_champions to anon, authenticated;

create table if not exists public.game_week_champions_done (week_start date primary key);
alter table public.game_week_champions_done enable row level security;

-- Vorwoche auswerten (einmalig, danach sofort fertig)
create or replace function public.ensure_week_champions()
returns void language plpgsql security definer set search_path = '' as $$
declare
  ws timestamptz := public.quest_week_start();
  lw date := (public.quest_week_start() at time zone 'Europe/Berlin')::date - 7;
  r record;
begin
  if exists (select 1 from public.game_week_champions_done where week_start = lw) then return; end if;
  perform pg_advisory_xact_lock(hashtext('week_champions_' || lw::text));
  if exists (select 1 from public.game_week_champions_done where week_start = lw) then return; end if;
  for r in
    select e.user_id, sum(e.xp)::int as xp, row_number() over (order by sum(e.xp) desc, min(e.created_at)) as place
    from public.game_score_events e
    join public.profiles p on p.id = e.user_id
    where e.created_at >= ws - interval '7 days' and e.created_at < ws
    group by e.user_id having sum(e.xp) > 0
    order by 3 limit 10
  loop
    insert into public.game_week_champions (week_start, user_id, place, xp, coins)
      values (lw, r.user_id, r.place, r.xp, case when r.place = 1 then 300 when r.place <= 3 then 200 else 100 end);
    insert into public.game_profiles (user_id, coins) values (r.user_id, case when r.place = 1 then 300 when r.place <= 3 then 200 else 100 end)
      on conflict (user_id) do update set coins = public.game_profiles.coins + excluded.coins;
    insert into public.game_inventory (user_id, item, source) values (r.user_id, 'champion', 'champion') on conflict do nothing;
  end loop;
  insert into public.game_week_champions_done (week_start) values (lw);
end; $$;
grant execute on function public.ensure_week_champions() to anon, authenticated;

-- Champion-Statistik einer Person (für Profil-Abzeichen)
create or replace function public.champion_stats(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('weeks', count(*), 'best', coalesce(min(place), 0), 'wins', count(*) filter (where place = 1))
  from public.game_week_champions where user_id = p_user
$$;
grant execute on function public.champion_stats(uuid) to anon, authenticated;

-- Champions der letzten Woche (für die Rangliste)
create or replace function public.last_week_champions()
returns table (place integer, user_id uuid, username text, avatar_url text, xp integer)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.ensure_week_champions();
  return query
    select c.place, c.user_id, p.username, p.avatar_url, c.xp
    from public.game_week_champions c join public.profiles p on p.id = c.user_id
    where c.week_start = (public.quest_week_start() at time zone 'Europe/Berlin')::date - 7
    order by c.place;
end; $$;
grant execute on function public.last_week_champions() to anon, authenticated;

-- ------------------------------------------------------------ Saison-Pass
create table if not exists public.game_pass_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  season text not null check (season ~ '^\d{4}-Q[1-4]$'),
  tier integer not null check (tier between 1 and 30),
  claimed_at timestamptz not null default now(),
  primary key (user_id, season, tier)
);
alter table public.game_pass_claims enable row level security;

-- Belohnung einer Stufe
create or replace function public.pass_reward(p_tier integer)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when p_tier = 10 then jsonb_build_object('coins', 50, 'item', 'pixel')
    when p_tier = 20 then jsonb_build_object('coins', 50, 'item', 'crown')
    when p_tier = 30 then jsonb_build_object('coins', 50, 'item', 'cosmos')
    when p_tier % 5 = 0 then jsonb_build_object('coins', 100)
    else jsonb_build_object('coins', 30) end
$$;

create or replace function public.pass_season_bounds()
returns table (season text, starts timestamptz, ends timestamptz)
language sql stable set search_path = '' as $$
  with q as (select date_trunc('quarter', now() at time zone 'Europe/Berlin') as s)
  select to_char(q.s, 'YYYY') || '-Q' || to_char(q.s, 'Q'),
         q.s at time zone 'Europe/Berlin', (q.s + interval '3 months') at time zone 'Europe/Berlin'
  from q
$$;

-- Stand des Passes für die eigene Person
create or replace function public.pass_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  b record;
  sxp integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into b from public.pass_season_bounds();
  select coalesce(sum(xp), 0)::int into sxp from public.game_score_events
    where user_id = uid and created_at >= b.starts and created_at < b.ends;
  return jsonb_build_object(
    'season', b.season, 'ends', b.ends,
    'days_left', greatest(0, ceil(extract(epoch from (b.ends - now())) / 86400))::int,
    'xp', sxp, 'per_tier', 150, 'tier', least(30, sxp / 150),
    'claimed', coalesce((select jsonb_agg(tier order by tier) from public.game_pass_claims where user_id = uid and season = b.season), '[]'::jsonb),
    'rewards', (select jsonb_agg(public.pass_reward(t) || jsonb_build_object('tier', t) order by t) from generate_series(1, 30) t)
  );
end; $$;
revoke all on function public.pass_state() from public, anon;
grant execute on function public.pass_state() to authenticated;

-- Alle erreichten, noch nicht abgeholten Stufen abholen
create or replace function public.claim_pass()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  b record;
  sxp integer;
  reached integer;
  t integer;
  rw jsonb;
  total integer := 0;
  items text[] := '{}';
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('pass_' || uid::text));
  select * into b from public.pass_season_bounds();
  select coalesce(sum(xp), 0)::int into sxp from public.game_score_events
    where user_id = uid and created_at >= b.starts and created_at < b.ends;
  reached := least(30, sxp / 150);
  for t in 1..reached loop
    insert into public.game_pass_claims (user_id, season, tier) values (uid, b.season, t) on conflict do nothing;
    if found then
      rw := public.pass_reward(t);
      total := total + (rw->>'coins')::int;
      if rw ? 'item' then
        insert into public.game_inventory (user_id, item, source) values (uid, rw->>'item', 'pass') on conflict do nothing;
        items := items || (rw->>'item');
      end if;
    end if;
  end loop;
  if total > 0 then
    insert into public.game_profiles (user_id, coins) values (uid, total)
      on conflict (user_id) do update set coins = public.game_profiles.coins + excluded.coins;
  end if;
  return jsonb_build_object('coins', total, 'items', to_jsonb(items));
end; $$;
revoke all on function public.claim_pass() from public, anon;
grant execute on function public.claim_pass() to authenticated;
