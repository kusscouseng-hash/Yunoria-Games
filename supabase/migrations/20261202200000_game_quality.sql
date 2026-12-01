-- =============================================================================
-- Yunoria Games – Migration G24: Qualitäts-Erkennung für den Admin
-- Vergleicht, wie viele angemeldete Spieler ein Spiel geöffnet haben (Verlauf) mit denen,
-- die mindestens 1 Minute (bzw. 5 Minuten) gespielt haben. Spiele, die fast alle sofort
-- wieder verlassen, werden dem Admin zum Aussortieren gezeigt. Nur Admins.
-- =============================================================================

create or replace function public.admin_game_quality(p_min integer default 8)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  with opened as (
    select game_key, count(*)::int as openers from public.game_recent group by game_key
  ), played as (
    select game_key, count(*) filter (where minutes >= 1)::int as stayers, count(*) filter (where minutes >= 5)::int as engaged,
           sum(minutes)::int as minutes
    from public.game_play_stats group by game_key
  ), q as (
    select o.game_key as key, o.openers, coalesce(p.stayers, 0) as stayers, coalesce(p.engaged, 0) as engaged,
           round(100 - 100.0 * least(coalesce(p.stayers, 0), o.openers) / o.openers)::int as quit,
           round(coalesce(p.minutes, 0)::numeric / o.openers, 1) as avg_minutes
    from opened o left join played p on p.game_key = o.game_key
    where o.openers >= greatest(coalesce(p_min, 8), 3)
  )
  select jsonb_build_object(
    'worst', coalesce((select jsonb_agg(to_jsonb(w)) from (select * from q where quit >= 60 order by quit desc, openers desc limit 30) w), '[]'::jsonb),
    'best', coalesce((select jsonb_agg(to_jsonb(b)) from (select * from q order by avg_minutes desc limit 15) b), '[]'::jsonb),
    'games', (select count(*) from q)
  ) into res;
  return res;
end; $$;
revoke all on function public.admin_game_quality(integer) from public, anon;
grant execute on function public.admin_game_quality(integer) to authenticated;
