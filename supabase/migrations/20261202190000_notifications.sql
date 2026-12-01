-- =============================================================================
-- Yunoria Games – Migration G23: Benachrichtigungs-Glocke
-- Die Glocke wird aus dem aktuellen Stand berechnet (keine extra Nachrichten-Tabelle):
--   zum Erledigen: Freundschaftsanfragen, Duell-Sieg, Pass-Stufen, Einladungs-Belohnungen,
--                  geschaffte Wochen-Aufgaben, Tagesbonus; für Admins: Meldungen, Einreichungen
--   zum Lesen:     angenommene Anfragen, Wochen-Champion (gelten als gelesen nach dem Öffnen)
-- Braucht G6–G21.
-- =============================================================================

create table if not exists public.game_notif_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null default '-infinity'
);
alter table public.game_notif_state enable row level security;

create or replace function public.my_notifications()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  seen timestamptz;
  items jsonb := '[]'::jsonb;
  todo integer := 0;
  fresh integer := 0;
  ws timestamptz := public.quest_week_start();
  lw date := (public.quest_week_start() at time zone 'Europe/Berlin')::date - 7;
  today date := (now() at time zone 'Europe/Berlin')::date;
  r record;
  n integer;
  gid uuid;
  gtag text;
  opp uuid;
  b record;
  sxp integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select seen_at into seen from public.game_notif_state where user_id = uid;
  seen := coalesce(seen, '-infinity');

  -- Freundschaftsanfragen (bleiben, bis man sie beantwortet)
  for r in
    select p.username, f.created_at from public.friendships f join public.profiles p on p.id = f.requester
    where f.addressee = uid and f.status = 'pending' order by f.created_at desc limit 10
  loop
    items := items || jsonb_build_object('kind', 'friend_request', 'name', r.username, 'at', r.created_at, 'todo', true);
    todo := todo + 1;
  end loop;

  -- Angenommene Anfragen (letzte 14 Tage)
  for r in
    select p.username, f.accepted_at from public.friendships f join public.profiles p on p.id = f.addressee
    where f.requester = uid and f.status = 'accepted' and f.accepted_at > now() - interval '14 days'
    order by f.accepted_at desc limit 5
  loop
    items := items || jsonb_build_object('kind', 'friend_accepted', 'name', r.username, 'at', r.accepted_at, 'todo', false, 'new', r.accepted_at > seen);
    if r.accepted_at > seen then fresh := fresh + 1; end if;
  end loop;

  -- Gilden-Duell gewonnen, Belohnung noch offen
  select m.guild_id, g.tag into gid, gtag from public.guild_members m join public.guilds g on g.id = m.guild_id where m.user_id = uid;
  if gid is not null and not exists (select 1 from public.guild_duel_claims where user_id = uid and week_start = lw) then
    select case when guild_a = gid then guild_b else guild_a end into opp
      from public.guild_duels where week_start = lw and (guild_a = gid or guild_b = gid);
    if opp is not null
       and public.guild_week_score(gid, ws - interval '7 days') > public.guild_week_score(opp, ws - interval '7 days')
       and coalesce((select sum(xp) from public.game_score_events where user_id = uid and game <> 'quest'
                     and created_at >= ws - interval '7 days' and created_at < ws), 0) >= 20 then
      items := items || jsonb_build_object('kind', 'duel_won', 'tag', gtag, 'at', ws, 'todo', true);
      todo := todo + 1;
    end if;
  end if;

  -- Saison-Pass: erreichte, nicht abgeholte Stufen
  select * into b from public.pass_season_bounds();
  select coalesce(sum(xp), 0)::int into sxp from public.game_score_events where user_id = uid and created_at >= b.starts and created_at < b.ends;
  n := least(30, sxp / 150) - (select count(*) from public.game_pass_claims where user_id = uid and season = b.season);
  if n > 0 then
    items := items || jsonb_build_object('kind', 'pass', 'n', n, 'at', now(), 'todo', true);
    todo := todo + 1;
  end if;

  -- Einladungs-Belohnungen bereit
  select count(*) into n from public.referrals rf left join public.game_profiles g on g.user_id = rf.invitee
    where rf.inviter = uid and rf.rewarded_at is null and coalesce(g.xp, 0) >= public.game_xp_for_level(10);
  if n > 0 then
    items := items || jsonb_build_object('kind', 'referral', 'n', n, 'at', now(), 'todo', true);
    todo := todo + 1;
  end if;

  -- Geschaffte, nicht abgeholte Wochen-Aufgaben
  select count(*) into n from public.quest_progress(uid) p
    where p.progress >= p.goal and not exists (select 1 from public.game_quest_claims c
      where c.user_id = uid and c.week_start = (ws at time zone 'Europe/Berlin')::date and c.quest = p.quest);
  if n > 0 then
    items := items || jsonb_build_object('kind', 'quests', 'n', n, 'at', now(), 'todo', true);
    todo := todo + 1;
  end if;

  -- Wochen-Champion letzte Woche
  perform public.ensure_week_champions();
  select place into n from public.game_week_champions where week_start = lw and user_id = uid;
  if n is not null then
    items := items || jsonb_build_object('kind', 'champion', 'place', n, 'at', ws, 'todo', false, 'new', ws > seen);
    if ws > seen then fresh := fresh + 1; end if;
  end if;

  -- Tagesbonus noch nicht abgeholt
  if not exists (select 1 from public.game_streaks where user_id = uid and last_day = today) then
    items := items || jsonb_build_object('kind', 'daily', 'at', now(), 'todo', true);
    todo := todo + 1;
  end if;

  -- Admin: offene Meldungen und Einreichungen
  if public.is_admin() then
    select count(distinct game_key) into n from public.game_reports where resolved_at is null;
    if n > 0 then items := items || jsonb_build_object('kind', 'admin_reports', 'n', n, 'at', now(), 'todo', true); todo := todo + 1; end if;
    select count(*) into n from public.community_games where status = 'pending';
    if n > 0 then items := items || jsonb_build_object('kind', 'admin_community', 'n', n, 'at', now(), 'todo', true); todo := todo + 1; end if;
  end if;

  return jsonb_build_object('unread', todo + fresh, 'items', items);
end; $$;
revoke all on function public.my_notifications() from public, anon;
grant execute on function public.my_notifications() to authenticated;

create or replace function public.mark_notifications_seen()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.game_notif_state (user_id, seen_at) values (auth.uid(), now())
    on conflict (user_id) do update set seen_at = now();
end; $$;
revoke all on function public.mark_notifications_seen() from public, anon;
grant execute on function public.mark_notifications_seen() to authenticated;
