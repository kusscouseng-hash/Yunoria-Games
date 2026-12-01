-- =============================================================================
-- Yunoria Games – Migration G17: Gilden-Duell pro Woche
-- Zu Wochenbeginn (beim ersten Aufruf) werden alle Gruppen paarweise eingeteilt – nach
-- Größe sortiert, damit ähnlich große gegeneinander spielen. Die Paare bleiben die Woche über fest.
-- Gewertet werden die Spiele-XP der Woche pro Mitglied (fair zwischen Trupp, Clan und Gilde).
-- Nach Wochenende holt sich jedes Mitglied der Gewinner-Gruppe +30 XP ab – wer in der
-- Duell-Woche selbst mindestens 20 XP gesammelt hat. Braucht G6 (quest_week_start).
-- =============================================================================

create table if not exists public.guild_duels (
  week_start date not null,
  guild_a uuid not null references public.guilds(id) on delete cascade,
  guild_b uuid references public.guilds(id) on delete cascade,
  primary key (week_start, guild_a)
);
create index if not exists guild_duels_b on public.guild_duels (week_start, guild_b);
alter table public.guild_duels enable row level security;
drop policy if exists "guild_duels_read" on public.guild_duels;
create policy "guild_duels_read" on public.guild_duels for select to anon, authenticated using (true);
grant select on public.guild_duels to anon, authenticated;

create table if not exists public.guild_duel_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
alter table public.guild_duel_claims enable row level security;

-- Paare der laufenden Woche anlegen (nur beim ersten Aufruf der Woche)
create or replace function public.ensure_guild_duels()
returns void language plpgsql security definer set search_path = '' as $$
declare
  wk date := (public.quest_week_start() at time zone 'Europe/Berlin')::date;
  ids uuid[];
  i integer := 1;
begin
  if exists (select 1 from public.guild_duels where week_start = wk) then return; end if;
  perform pg_advisory_xact_lock(hashtext('guild_duels_' || wk::text));
  if exists (select 1 from public.guild_duels where week_start = wk) then return; end if;
  select array_agg(id order by n desc, md5(id::text || wk::text)) into ids
  from (select g.id, (select count(*) from public.guild_members m where m.guild_id = g.id) as n from public.guilds g) x
  where n > 0;
  if ids is null then return; end if;
  while i <= array_length(ids, 1) loop
    insert into public.guild_duels (week_start, guild_a, guild_b) values (wk, ids[i], case when i + 1 <= array_length(ids, 1) then ids[i + 1] end);
    i := i + 2;
  end loop;
end; $$;
grant execute on function public.ensure_guild_duels() to anon, authenticated;

-- XP pro Mitglied einer Gruppe in einer Woche
create or replace function public.guild_week_score(p_guild uuid, p_from timestamptz)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(sum(e.xp), 0)::numeric / greatest(1, (select count(*) from public.guild_members where guild_id = p_guild))
  from public.guild_members m join public.game_score_events e on e.user_id = m.user_id
  where m.guild_id = p_guild and e.game <> 'quest' and e.created_at >= p_from and e.created_at < p_from + interval '7 days'
$$;

-- Duell einer Gruppe (laufende Woche): Gegner und Stand; dazu letzte Woche (Ergebnis/Belohnung)
create or replace function public.guild_duel(p_guild uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ws timestamptz := public.quest_week_start();
  wk date := (public.quest_week_start() at time zone 'Europe/Berlin')::date;
  lw date := wk - 7;
  opp uuid;
  last_opp uuid;
  last_won boolean := null;
  og record;
begin
  perform public.ensure_guild_duels();
  select case when guild_a = p_guild then guild_b else guild_a end into opp
    from public.guild_duels where week_start = wk and (guild_a = p_guild or guild_b = p_guild);
  select case when guild_a = p_guild then guild_b else guild_a end into last_opp
    from public.guild_duels where week_start = lw and (guild_a = p_guild or guild_b = p_guild);
  if last_opp is not null then
    last_won := public.guild_week_score(p_guild, ws - interval '7 days') > public.guild_week_score(last_opp, ws - interval '7 days');
  end if;
  select id, name, tag, color into og from public.guilds where id = opp;
  return jsonb_build_object(
    'opponent', case when og.id is null then null else jsonb_build_object('id', og.id, 'name', og.name, 'tag', og.tag, 'color', og.color) end,
    'mine', round(public.guild_week_score(p_guild, ws), 1),
    'theirs', case when og.id is null then null else round(public.guild_week_score(og.id, ws), 1) end,
    'hours_left', greatest(1, ceil(extract(epoch from (ws + interval '7 days' - now())) / 3600))::int,
    'last_won', last_won,
    'claimed', exists (select 1 from public.guild_duel_claims c where c.user_id = auth.uid() and c.week_start = lw)
  );
end; $$;
grant execute on function public.guild_duel(uuid) to anon, authenticated;

-- Belohnung für das gewonnene Duell der letzten Woche abholen
create or replace function public.claim_guild_duel()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws timestamptz := public.quest_week_start();
  lw date := (public.quest_week_start() at time zone 'Europe/Berlin')::date - 7;
  gid uuid;
  opp uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select guild_id into gid from public.guild_members where user_id = uid;
  if gid is null then raise exception 'no_guild' using errcode = 'P0001'; end if;
  select case when guild_a = gid then guild_b else guild_a end into opp
    from public.guild_duels where week_start = lw and (guild_a = gid or guild_b = gid);
  if opp is null then raise exception 'no_duel' using errcode = 'P0001'; end if;
  if public.guild_week_score(gid, ws - interval '7 days') <= public.guild_week_score(opp, ws - interval '7 days') then
    raise exception 'not_won' using errcode = 'P0001';
  end if;
  if coalesce((select sum(xp) from public.game_score_events where user_id = uid and game <> 'quest'
               and created_at >= ws - interval '7 days' and created_at < ws), 0) < 20 then
    raise exception 'too_little' using errcode = 'P0001';
  end if;
  insert into public.guild_duel_claims (user_id, week_start) values (uid, lw) on conflict do nothing;
  if not found then return jsonb_build_object('claimed', false, 'xp', 0); end if;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'quest', 2, 0, 30);
  insert into public.game_profiles (user_id, xp) values (uid, 30)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now();
  return jsonb_build_object('claimed', true, 'xp', 30);
end; $$;
revoke all on function public.claim_guild_duel() from public, anon;
grant execute on function public.claim_guild_duel() to authenticated;
