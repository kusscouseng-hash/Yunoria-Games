-- =============================================================================
-- Yunoria Games – Migration G9: Profilrahmen und Titel
-- Werden über Spiele-Level und Abzeichen-Werte freigeschaltet (gleiche Regeln wie
-- src/lib/cosmetics.ts). Die Datenbank prüft beim Auswählen selbst, ob etwas frei ist.
-- Rahmen und Titel sind öffentlich (game_profiles ist für alle lesbar).
-- =============================================================================

alter table public.game_profiles add column if not exists frame text not null default 'none';
alter table public.game_profiles add column if not exists title text;
alter table public.game_profiles drop constraint if exists game_profiles_frame_format;
alter table public.game_profiles add constraint game_profiles_frame_format check (frame ~ '^[a-z]{1,20}$');
alter table public.game_profiles drop constraint if exists game_profiles_title_format;
alter table public.game_profiles add constraint game_profiles_title_format check (title is null or title ~ '^[a-z]{1,20}$');

-- Ist ein Rahmen/Titel für jemanden frei? (Admins und Inhaber: alles)
create or replace function public.cosmetic_unlocked(p_user uuid, p_kind text, p_id text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  xp bigint := coalesce((select gp.xp from public.game_profiles gp where gp.user_id = p_user), 0);
  b jsonb := public.badge_stats(p_user);
  lvl integer;
begin
  if exists (select 1 from public.profiles p where p.id = p_user and (p.role = 'admin' or coalesce(p.is_owner, false))) then return true; end if;
  -- höchstes erreichtes Spiele-Level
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

-- Rahmen und Titel auswählen (Titel leer = keiner)
create or replace function public.set_game_cosmetics(p_frame text, p_title text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not public.cosmetic_unlocked(uid, 'frame', coalesce(p_frame, 'none')) then raise exception 'locked' using errcode = 'P0001'; end if;
  if p_title is not null and p_title <> '' and not public.cosmetic_unlocked(uid, 'title', p_title) then raise exception 'locked' using errcode = 'P0001'; end if;
  insert into public.game_profiles (user_id, frame, title) values (uid, coalesce(p_frame, 'none'), nullif(p_title, ''))
    on conflict (user_id) do update set frame = excluded.frame, title = excluded.title, updated_at = now();
end; $$;
revoke all on function public.set_game_cosmetics(text, text) from public, anon;
grant execute on function public.set_game_cosmetics(text, text) to authenticated;
