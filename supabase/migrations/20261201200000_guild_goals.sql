-- =============================================================================
-- Yunoria Games – Migration G11: Gilden-Wochenziel
-- Jede Gruppe (Trupp, Clan, Gilde) sammelt die Spiele-XP ihrer Mitglieder pro Woche
-- (Mo 00:00 bis So 23:59, deutsche Zeit). Ziel: 200 XP pro Mitglied, mindestens 400.
-- Ist das Ziel geschafft, holt jedes Mitglied einmal +50 XP ab – aber nur, wer in dieser
-- Woche selbst mindestens 20 XP beigetragen hat (kein Abholen durch schnelles Beitreten).
-- Die Belohnung zählt nicht zum Spielzeit-Tageslimit (wird als 'quest' verbucht).
-- Braucht Migration G6 (quest_week_start).
-- =============================================================================

create table if not exists public.game_guild_goal_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  guild_id uuid not null references public.guilds(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
alter table public.game_guild_goal_claims enable row level security;
drop policy if exists "game_guild_goal_claims_select_own" on public.game_guild_goal_claims;
create policy "game_guild_goal_claims_select_own" on public.game_guild_goal_claims for select to authenticated using (user_id = auth.uid());

-- Stand des Wochenziels einer Gruppe (für alle sichtbar, nur Summen)
create or replace function public.guild_goal(p_guild uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with ws as (select public.quest_week_start() as t),
  m as (select count(*)::int as n from public.guild_members where guild_id = p_guild),
  p as (
    select coalesce(sum(e.xp), 0)::int as xp
    from public.guild_members gm join public.game_score_events e on e.user_id = gm.user_id, ws
    where gm.guild_id = p_guild and e.created_at >= ws.t
  )
  select jsonb_build_object(
    'goal', greatest(400, (select n from m) * 200),
    'progress', (select xp from p),
    'members', (select n from m),
    'reward', 50,
    'hours_left', greatest(1, ceil(extract(epoch from ((select t from ws) + interval '7 days' - now())) / 3600))::int,
    'claimed', exists (select 1 from public.game_guild_goal_claims c, ws
                       where c.user_id = auth.uid() and c.week_start = ((ws.t at time zone 'Europe/Berlin')::date)),
    'my_xp', coalesce((select sum(e.xp)::int from public.game_score_events e, ws where e.user_id = auth.uid() and e.created_at >= ws.t), 0)
  )
$$;
grant execute on function public.guild_goal(uuid) to anon, authenticated;

-- Belohnung abholen
create or replace function public.claim_guild_goal()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws timestamptz := public.quest_week_start();
  wk date := (public.quest_week_start() at time zone 'Europe/Berlin')::date;
  gid uuid;
  g jsonb;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select guild_id into gid from public.guild_members where user_id = uid;
  if gid is null then raise exception 'no_guild' using errcode = 'P0001'; end if;
  g := public.guild_goal(gid);
  if (g->>'progress')::int < (g->>'goal')::int then raise exception 'not_done' using errcode = 'P0001'; end if;
  if coalesce((select sum(e.xp) from public.game_score_events e where e.user_id = uid and e.created_at >= ws and e.game <> 'quest'), 0) < 20 then
    raise exception 'too_little' using errcode = 'P0001';
  end if;
  insert into public.game_guild_goal_claims (user_id, week_start, guild_id) values (uid, wk, gid) on conflict do nothing;
  if not found then return jsonb_build_object('claimed', false, 'xp', 0); end if;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'quest', 0, 0, 50);
  insert into public.game_profiles (user_id, xp) values (uid, 50)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now();
  return jsonb_build_object('claimed', true, 'xp', 50);
end; $$;
revoke all on function public.claim_guild_goal() from public, anon;
grant execute on function public.claim_guild_goal() to authenticated;
