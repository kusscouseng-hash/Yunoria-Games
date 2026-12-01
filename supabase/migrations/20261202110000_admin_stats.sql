-- =============================================================================
-- Yunoria Games – Migration G15: Statistik für den Admin-Bereich
-- Nur Zahlen (keine Namen): Konten, aktive Spieler, Spielminuten, Verlauf der letzten
-- 14 Tage und die meistgespielten Spiele. Nur für Admins.
-- =============================================================================

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  day0 timestamptz := (date_trunc('day', now() at time zone 'Europe/Berlin')) at time zone 'Europe/Berlin';
  out jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'users_total', (select count(*) from public.profiles),
    'users_today', (select count(*) from public.profiles where created_at >= day0),
    'users_7d', (select count(*) from public.profiles where created_at >= day0 - interval '6 days'),
    'players_total', (select count(*) from public.game_profiles where xp > 0),
    'active_today', (select count(distinct user_id) from public.game_score_events where created_at >= day0),
    'active_7d', (select count(distinct user_id) from public.game_score_events where created_at >= day0 - interval '6 days'),
    'minutes_today', (select count(*) from public.game_score_events where game = 'arcade' and created_at >= day0),
    'minutes_7d', (select count(*) from public.game_score_events where game = 'arcade' and created_at >= day0 - interval '6 days'),
    'guilds', (select count(*) from public.guilds),
    'days', (
      select jsonb_agg(jsonb_build_object(
        'day', to_char(d, 'DD.MM.'),
        'active', (select count(distinct e.user_id) from public.game_score_events e
                   where e.created_at >= (d::timestamp at time zone 'Europe/Berlin') and e.created_at < ((d + 1)::timestamp at time zone 'Europe/Berlin')),
        'new', (select count(*) from public.profiles p
                where p.created_at >= (d::timestamp at time zone 'Europe/Berlin') and p.created_at < ((d + 1)::timestamp at time zone 'Europe/Berlin'))
      ) order by d)
      from generate_series((now() at time zone 'Europe/Berlin')::date - 13, (now() at time zone 'Europe/Berlin')::date, interval '1 day') g(dd)
      cross join lateral (select g.dd::date as d) x
    ),
    'top_games', (
      select coalesce(jsonb_agg(jsonb_build_object('key', game_key, 'minutes', m, 'players', n) order by m desc), '[]'::jsonb)
      from (
        select game_key, sum(minutes)::int as m, count(*)::int as n
        from public.game_play_stats where last_played >= day0 - interval '6 days'
        group by game_key order by sum(minutes) desc limit 10
      ) t
    )
  ) into out;
  return out;
end; $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;
