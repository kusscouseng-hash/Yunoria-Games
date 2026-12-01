-- =============================================================================
-- Yunoria Games – Migration G14: Spiel des Tages
-- Die Seite wählt jeden Tag (deutsche Zeit) ein Spiel aus – für alle gleich – und meldet es
-- hier an; der erste Eintrag des Tages gilt. Wer dieses Spiel spielt, bekommt pro Spielminute
-- die XP noch einmal als Bonus (doppelte XP). Der Bonus gibt es nur, solange die normale
-- Spielminute XP bringt – das Tageslimit bremst also auch den Bonus.
-- =============================================================================

create table if not exists public.game_of_day (
  day date primary key,
  game_key text not null check (game_key ~ '^[a-z0-9:-]{1,80}$'),
  created_at timestamptz not null default now()
);
alter table public.game_of_day enable row level security;
drop policy if exists "game_of_day_read" on public.game_of_day;
create policy "game_of_day_read" on public.game_of_day for select to anon, authenticated using (true);
grant select on public.game_of_day to anon, authenticated;

-- Heutiges Spiel festlegen (nur wenn für heute noch keins feststeht) und zurückgeben
create or replace function public.ensure_game_of_day(p_key text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Europe/Berlin')::date;
  k text;
begin
  select game_key into k from public.game_of_day where day = today;
  if k is not null then return k; end if;
  if p_key is null or p_key !~ '^[a-z0-9:-]{1,80}$' then return null; end if;
  insert into public.game_of_day (day, game_key) values (today, p_key) on conflict (day) do nothing;
  select game_key into k from public.game_of_day where day = today;
  return k;
end; $$;
grant execute on function public.ensure_game_of_day(text) to anon, authenticated;

-- Spielminute mit Spielname: Statistik wie bisher + Bonus fürs Spiel des Tages
create or replace function public.claim_arcade_minute(p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r jsonb;
  bonus integer;
  new_xp integer;
begin
  r := public.claim_arcade_minute();
  if p_key ~ '^[a-z0-9:-]{1,80}$' then
    insert into public.game_play_stats (user_id, game_key, minutes) values (auth.uid(), p_key, 1)
      on conflict (user_id, game_key) do update set minutes = public.game_play_stats.minutes + 1, last_played = now();
    bonus := coalesce((r->>'xp')::int, 0);
    if bonus > 0 and exists (select 1 from public.game_of_day where day = (now() at time zone 'Europe/Berlin')::date and game_key = p_key) then
      -- als 'quest' verbucht: zählt zur Rangliste, nicht zum Spielzeit-Tageslimit
      insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (auth.uid(), 'quest', 1, 0, bonus);
      update public.game_profiles set xp = xp + bonus, updated_at = now() where user_id = auth.uid() returning xp into new_xp;
      r := r || jsonb_build_object('bonus', bonus, 'xp', bonus * 2, 'total_xp', new_xp);
    end if;
  end if;
  return r;
end; $$;
revoke all on function public.claim_arcade_minute(text) from public, anon;
grant execute on function public.claim_arcade_minute(text) to authenticated;
