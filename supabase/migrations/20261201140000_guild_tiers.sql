-- =============================================================================
-- Yunoria Games – Migration G8: Gruppen-Stufen (gilt für beide Seiten – Gilden sind gemeinsam)
--   ab Level 25:  Trupp  – bis 5 Mitglieder
--   ab Level 50:  Clan   – bis 10 Mitglieder
--   ab Level 100: Gilde  – bis 25 Mitglieder
-- Es zählt das höhere Level: Lesen (Yunoria Scans, Formel xp_for_level) oder Spielen
-- (Yunoria Games, Formel game_xp_for_level – gleich wie src/lib/levels.ts).
-- Die Stufe einer Gruppe richtet sich nach ihrem Anführer: Steigt er auf, wächst die Gruppe mit.
-- Gruppen, die schon mehr Mitglieder haben, behalten alle – nehmen aber keine neuen auf.
-- Admins und der Inhaber gelten immer als Stufe 3.
-- =============================================================================

-- Gesamt-XP für ein Spiele-Level (wie totalXpForLevel in src/lib/levels.ts)
create or replace function public.game_xp_for_level(p_level integer)
returns bigint language sql immutable set search_path = '' as $$
  with v as (select greatest(0, p_level - 1)::numeric as n)
  select round(15 * n + 5 * n * (n - 1) / 2 + (81180::numeric / 318549) * (n - 1) * n * (2 * n - 1) / 6)::bigint from v
$$;

-- Stufe, die jemand gründen bzw. anführen kann: 0 = noch keine, 1 = Trupp, 2 = Clan, 3 = Gilde
create or replace function public.guild_tier(p_user uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare
  privileged boolean;
  rx bigint;
  gx bigint;
begin
  if p_user is null then return 0; end if;
  select (role = 'admin' or coalesce(is_owner, false)) into privileged from public.profiles where id = p_user;
  if coalesce(privileged, false) then return 3; end if;
  rx := public.current_system_xp(p_user);
  gx := coalesce((select xp from public.game_profiles where user_id = p_user), 0);
  if rx >= public.xp_for_level(100) or gx >= public.game_xp_for_level(100) then return 3; end if;
  if rx >= public.xp_for_level(50) or gx >= public.game_xp_for_level(50) then return 2; end if;
  if rx >= public.xp_for_level(25) or gx >= public.game_xp_for_level(25) then return 1; end if;
  return 0;
end; $$;

create or replace function public.guild_tier_limit(p_tier integer)
returns integer language sql immutable set search_path = '' as $$
  select case p_tier when 1 then 5 when 2 then 10 when 3 then 25 else 0 end
$$;

-- Stufe und Platz einer Gruppe (nach dem Anführer)
create or replace function public.guild_capacity(p_guild uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select public.guild_tier_limit(greatest(1, public.guild_tier(
    (select m.user_id from public.guild_members m where m.guild_id = p_guild and m.role = 'leader' limit 1))))
$$;

-- Für die Seite: Stufe und Platz mehrerer Gruppen auf einmal
create or replace function public.guild_tiers(p_ids uuid[])
returns table (guild_id uuid, tier integer, member_limit integer)
language sql stable security definer set search_path = '' as $$
  select g.id, t.tier, public.guild_tier_limit(t.tier)
  from public.guilds g
  cross join lateral (select greatest(1, public.guild_tier(
    (select m.user_id from public.guild_members m where m.guild_id = g.id and m.role = 'leader' limit 1))) as tier) t
  where g.id = any(p_ids)
$$;

-- Eigene Stufe (für die Gründen-Seite)
create or replace function public.my_guild_tier()
returns integer language sql stable security definer set search_path = '' as $$
  select public.guild_tier(auth.uid())
$$;

-- Gründen: ab Stufe 1 (Level 25)
create or replace function public.create_guild(p_name text, p_tag text, p_description text, p_emblem text, p_color text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  gid uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if public.guild_tier(uid) < 1 then
    raise exception 'level_too_low' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.guild_members where user_id = uid) then
    raise exception 'already_in_guild' using errcode = 'P0001';
  end if;
  insert into public.guilds (name, tag, description, emblem, color, owner_id)
  values (btrim(p_name), upper(btrim(p_tag)), nullif(btrim(coalesce(p_description, '')), ''), coalesce(nullif(btrim(p_emblem), ''), '⚔️'), coalesce(p_color, 'red'), uid)
  returning id into gid;
  insert into public.guild_members (guild_id, user_id, role) values (gid, uid, 'leader');
  return gid;
end;
$$;

-- Beitreten: Platz hängt von der Stufe ab
create or replace function public.join_guild(p_guild uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g record;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into g from public.guilds where id = p_guild for update;
  if g.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not g.is_open then raise exception 'guild_closed' using errcode = 'P0001'; end if;
  if exists (select 1 from public.guild_members where user_id = uid) then
    raise exception 'already_in_guild' using errcode = 'P0001';
  end if;
  if (select count(*) from public.guild_members where guild_id = p_guild) >= public.guild_capacity(p_guild) then
    raise exception 'guild_full' using errcode = 'P0001';
  end if;
  insert into public.guild_members (guild_id, user_id, role) values (p_guild, uid, 'member');
end;
$$;

revoke all on function public.guild_tier(uuid) from public, anon, authenticated;
grant execute on function public.game_xp_for_level(integer), public.guild_tier_limit(integer), public.guild_capacity(uuid), public.guild_tiers(uuid[]) to anon, authenticated;
revoke all on function public.my_guild_tier() from public, anon;
grant execute on function public.my_guild_tier() to authenticated;
revoke all on function public.create_guild(text, text, text, text, text), public.join_guild(uuid) from public, anon;
grant execute on function public.create_guild(text, text, text, text, text), public.join_guild(uuid) to authenticated;
