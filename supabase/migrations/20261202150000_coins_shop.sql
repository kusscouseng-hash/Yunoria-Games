-- =============================================================================
-- Yunoria Games – Migration G19: Coins, Shop, Avatar-Baukasten, Profil-Hintergründe, Serien-Schutz
--
-- Coins sind KOSTENLOS und nur durch Spielen zu verdienen: Für jeden XP-Punkt aus einem
-- Spiele-Ereignis gibt es 1 Coin (Spielminuten, Tagesbonus, Aufgaben, Duell usw.).
-- Es gibt keinen Kauf mit echtem Geld, keine Zufalls-Kisten und kein Tauschen zwischen Spielern.
--
-- Shop: Avatar-Teile (Frisuren, Augen, Hüte, Brillen, Extras), Profil-Hintergründe und „Eis“
-- (rettet die Tagesserie, wenn man einen Tag verpasst; höchstens 2 auf Vorrat).
-- Der Avatar gilt nur auf Yunoria Games – das Profilbild auf Yunoria Scans bleibt unverändert.
-- Preise stehen nur hier in der Datenbank (die Seite zeigt sie von hier an).
-- =============================================================================

alter table public.game_profiles add column if not exists coins integer not null default 0;
alter table public.game_profiles drop constraint if exists game_profiles_coins_positive;
alter table public.game_profiles add constraint game_profiles_coins_positive check (coins >= 0);
alter table public.game_profiles add column if not exists avatar jsonb;
alter table public.game_profiles add column if not exists banner text not null default 'none';
alter table public.game_profiles drop constraint if exists game_profiles_banner_format;
alter table public.game_profiles add constraint game_profiles_banner_format check (banner ~ '^[a-z]{1,20}$');
alter table public.game_streaks add column if not exists freezes integer not null default 0;

-- ------------------------------------------------------------ Coins verdienen
-- Jedes Spiele-Ereignis mit XP bringt gleich viele Coins.
create or replace function public.game_coins_from_xp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.xp > 0 then
    insert into public.game_profiles (user_id, coins) values (new.user_id, new.xp)
      on conflict (user_id) do update set coins = public.game_profiles.coins + excluded.coins;
  end if;
  return new;
end; $$;
drop trigger if exists game_coins_from_xp on public.game_score_events;
create trigger game_coins_from_xp after insert on public.game_score_events
  for each row execute function public.game_coins_from_xp();

-- ------------------------------------------------------------ Shop-Artikel
-- price null = nicht kaufbar (nur über Saison-Pass oder Wochen-Champion)
create table if not exists public.shop_items (
  id text primary key check (id ~ '^[a-z]{1,20}$'),
  kind text not null check (kind in ('hair', 'eyes', 'hat', 'glasses', 'extra', 'banner', 'freeze')),
  price integer check (price is null or price >= 0),
  min_level integer not null default 1,
  sort integer not null default 0
);
alter table public.shop_items enable row level security;
drop policy if exists "shop_items_read" on public.shop_items;
create policy "shop_items_read" on public.shop_items for select to anon, authenticated using (true);
grant select on public.shop_items to anon, authenticated;

insert into public.shop_items (id, kind, price, min_level, sort) values
  -- Frisuren
  ('short', 'hair', 0, 1, 1), ('long', 'hair', 0, 1, 2), ('bob', 'hair', 0, 1, 3), ('bald', 'hair', 0, 1, 4),
  ('sidepart', 'hair', 150, 1, 5), ('spiky', 'hair', 150, 1, 6), ('curly', 'hair', 200, 1, 7), ('ponytail', 'hair', 200, 1, 8),
  ('bun', 'hair', 250, 1, 9), ('twintails', 'hair', 350, 3, 10), ('mohawk', 'hair', 400, 5, 11), ('afro', 'hair', 400, 5, 12),
  -- Augen
  ('dots', 'eyes', 0, 1, 1), ('happy', 'eyes', 0, 1, 2), ('sleepy', 'eyes', 0, 1, 3),
  ('wink', 'eyes', 150, 1, 4), ('sparkle', 'eyes', 300, 5, 5), ('stars', 'eyes', 500, 10, 6),
  -- Hüte
  ('cap', 'hat', 200, 1, 1), ('beanie', 'hat', 200, 1, 2), ('bow', 'hat', 250, 1, 3), ('headphones', 'hat', 350, 3, 4),
  ('catears', 'hat', 400, 5, 5), ('wizard', 'hat', 800, 15, 6), ('crown', 'hat', null, 1, 7),
  -- Brillen
  ('round', 'glasses', 150, 1, 1), ('square', 'glasses', 150, 1, 2), ('shades', 'glasses', 300, 3, 3),
  ('stargl', 'glasses', 500, 10, 4), ('monocle', 'glasses', 600, 10, 5), ('pixel', 'glasses', null, 1, 6),
  -- Extras
  ('blush', 'extra', 0, 1, 1), ('freckles', 'extra', 100, 1, 2), ('bandage', 'extra', 100, 1, 3),
  ('earring', 'extra', 200, 3, 4), ('halo', 'extra', 1500, 30, 5),
  -- Profil-Hintergründe
  ('sunset', 'banner', 300, 1, 1), ('ocean', 'banner', 300, 1, 2), ('forest', 'banner', 400, 3, 3), ('candy', 'banner', 400, 3, 4),
  ('galaxy', 'banner', 800, 10, 5), ('aurora', 'banner', 1200, 25, 6), ('lava', 'banner', 1200, 25, 7), ('gold', 'banner', 2500, 50, 8),
  ('cosmos', 'banner', null, 1, 9), ('champion', 'banner', null, 1, 10),
  -- Serien-Schutz
  ('freeze', 'freeze', 250, 1, 1)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, min_level = excluded.min_level, sort = excluded.sort;

create table if not exists public.game_inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null references public.shop_items(id) on delete cascade,
  source text not null default 'shop' check (source in ('shop', 'pass', 'champion', 'gift')),
  created_at timestamptz not null default now(),
  primary key (user_id, item)
);
alter table public.game_inventory enable row level security;
drop policy if exists "game_inventory_own" on public.game_inventory;
create policy "game_inventory_own" on public.game_inventory for select to authenticated using (user_id = auth.uid());
grant select on public.game_inventory to authenticated;

-- Höchstes Spiele-Level einer Person
create or replace function public.game_level_of(p_user uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(max(l), 1) from generate_series(1, 200) l
  where public.game_xp_for_level(l) <= coalesce((select xp from public.game_profiles where user_id = p_user), 0)
$$;

-- Darf jemand einen Artikel benutzen? (kostenlos, gekauft/verdient, oder Admin)
create or replace function public.item_usable(p_user uuid, p_kind text, p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_id = 'none'
    or exists (select 1 from public.shop_items i where i.id = p_id and i.kind = p_kind and i.price = 0)
    or exists (select 1 from public.game_inventory v join public.shop_items i on i.id = v.item
               where v.user_id = p_user and v.item = p_id and i.kind = p_kind)
    or exists (select 1 from public.profiles p where p.id = p_user and (p.role = 'admin' or coalesce(p.is_owner, false))
               and exists (select 1 from public.shop_items i where i.id = p_id and i.kind = p_kind))
$$;
revoke all on function public.item_usable(uuid, text, text) from public, anon, authenticated;

-- Kaufen
create or replace function public.buy_item(p_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  it record;
  have integer;
  f integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into it from public.shop_items where id = p_id;
  if it.id is null or it.price is null then raise exception 'not_for_sale' using errcode = 'P0001'; end if;
  if public.game_level_of(uid) < it.min_level then raise exception 'level_too_low' using errcode = 'P0001'; end if;
  insert into public.game_profiles (user_id) values (uid) on conflict do nothing;
  select coins into have from public.game_profiles where user_id = uid for update;
  if it.kind = 'freeze' then
    select freezes into f from public.game_streaks where user_id = uid;
    if coalesce(f, 0) >= 2 then raise exception 'freeze_full' using errcode = 'P0001'; end if;
  elsif exists (select 1 from public.game_inventory where user_id = uid and item = p_id) or it.price = 0 then
    raise exception 'owned' using errcode = 'P0001';
  end if;
  if have < it.price then raise exception 'not_enough' using errcode = 'P0001'; end if;
  update public.game_profiles set coins = coins - it.price, updated_at = now() where user_id = uid;
  if it.kind = 'freeze' then
    insert into public.game_streaks (user_id, freezes) values (uid, 1)
      on conflict (user_id) do update set freezes = least(2, public.game_streaks.freezes + 1);
  else
    insert into public.game_inventory (user_id, item, source) values (uid, p_id, 'shop');
  end if;
  return jsonb_build_object('coins', have - it.price);
end; $$;
revoke all on function public.buy_item(text) from public, anon;
grant execute on function public.buy_item(text) to authenticated;

-- Shop-Übersicht für die eigene Person
create or replace function public.my_shop()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  return jsonb_build_object(
    'coins', coalesce((select coins from public.game_profiles where user_id = uid), 0),
    'level', public.game_level_of(uid),
    'freezes', coalesce((select freezes from public.game_streaks where user_id = uid), 0),
    'owned', coalesce((select jsonb_agg(item) from public.game_inventory where user_id = uid), '[]'::jsonb),
    'admin', exists (select 1 from public.profiles p where p.id = uid and (p.role = 'admin' or coalesce(p.is_owner, false))),
    'avatar', (select avatar from public.game_profiles where user_id = uid),
    'banner', coalesce((select banner from public.game_profiles where user_id = uid), 'none'),
    'items', (select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'price', price, 'min_level', min_level) order by kind, sort) from public.shop_items)
  );
end; $$;
revoke all on function public.my_shop() from public, anon;
grant execute on function public.my_shop() to authenticated;

-- Avatar speichern (null = wieder normales Profilbild)
-- Aufbau: {skin 0-5, hairColor 0-9, bg 0-7, hair, eyes, mouth 0-4, hat, glasses, extra}
create or replace function public.set_game_avatar(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p is not null then
    if jsonb_typeof(p) <> 'object'
       or coalesce((p->>'skin')::int, -1) not between 0 and 5
       or coalesce((p->>'hairColor')::int, -1) not between 0 and 9
       or coalesce((p->>'bg')::int, -1) not between 0 and 7
       or coalesce((p->>'mouth')::int, -1) not between 0 and 4 then
      raise exception 'invalid' using errcode = 'P0001';
    end if;
    if not (public.item_usable(uid, 'hair', coalesce(p->>'hair', ''))
        and p->>'eyes' is not null and p->>'eyes' <> 'none' and public.item_usable(uid, 'eyes', p->>'eyes')
        and public.item_usable(uid, 'hat', coalesce(p->>'hat', 'none'))
        and public.item_usable(uid, 'glasses', coalesce(p->>'glasses', 'none'))
        and public.item_usable(uid, 'extra', coalesce(p->>'extra', 'none'))) then
      raise exception 'locked' using errcode = 'P0001';
    end if;
    p := jsonb_build_object('skin', (p->>'skin')::int, 'hairColor', (p->>'hairColor')::int, 'bg', (p->>'bg')::int,
      'mouth', (p->>'mouth')::int, 'hair', p->>'hair', 'eyes', p->>'eyes',
      'hat', coalesce(p->>'hat', 'none'), 'glasses', coalesce(p->>'glasses', 'none'), 'extra', coalesce(p->>'extra', 'none'));
  end if;
  insert into public.game_profiles (user_id, avatar) values (uid, p)
    on conflict (user_id) do update set avatar = excluded.avatar, updated_at = now();
end; $$;
revoke all on function public.set_game_avatar(jsonb) from public, anon;
grant execute on function public.set_game_avatar(jsonb) to authenticated;

-- Profil-Hintergrund wählen
create or replace function public.set_game_banner(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not public.item_usable(uid, 'banner', coalesce(p_id, 'none')) then raise exception 'locked' using errcode = 'P0001'; end if;
  insert into public.game_profiles (user_id, banner) values (uid, coalesce(p_id, 'none'))
    on conflict (user_id) do update set banner = excluded.banner, updated_at = now();
end; $$;
revoke all on function public.set_game_banner(text) from public, anon;
grant execute on function public.set_game_banner(text) to authenticated;

-- ------------------------------------------------------------ Tagesbonus mit „Eis“
-- Verpasste Tage werden mit Eis überbrückt (1 Eis pro verpasstem Tag), sonst beginnt die Serie neu.
-- Alle 7 Serientage gibt es 1 Eis geschenkt (höchstens 2 auf Vorrat).
create or replace function public.claim_daily_bonus()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Europe/Berlin')::date;
  s record;
  cur integer;
  xp integer;
  missed integer := 0;
  used integer := 0;
  fz integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into s from public.game_streaks where user_id = uid for update;
  if s.last_day = today then
    return jsonb_build_object('claimed', false, 'streak', s.current, 'best', s.best, 'xp', 0, 'freezes', s.freezes);
  end if;
  fz := coalesce(s.freezes, 0);
  if s.last_day is not null then missed := today - s.last_day - 1; end if;
  if s.last_day = today - 1 then
    cur := s.current + 1;
  elsif missed >= 1 and missed <= fz then
    used := missed;
    fz := fz - missed;
    cur := s.current + 1;
  else
    cur := 1;
  end if;
  if cur % 7 = 0 then fz := least(2, fz + 1); end if;
  xp := least(50, 5 + 5 * cur);
  insert into public.game_streaks (user_id, current, best, last_day, freezes) values (uid, cur, cur, today, fz)
    on conflict (user_id) do update set current = cur, best = greatest(public.game_streaks.best, cur), last_day = today, freezes = fz;
  insert into public.game_score_events (user_id, game, score, duration_ms, xp) values (uid, 'daily', cur, 0, xp);
  insert into public.game_profiles (user_id, xp) values (uid, xp)
    on conflict (user_id) do update set xp = public.game_profiles.xp + excluded.xp, updated_at = now();
  return jsonb_build_object('claimed', true, 'streak', cur, 'best', greatest(coalesce(s.best, 0), cur), 'xp', xp,
    'freezes', fz, 'freeze_used', used);
end; $$;
revoke all on function public.claim_daily_bonus() from public, anon;
grant execute on function public.claim_daily_bonus() to authenticated;
