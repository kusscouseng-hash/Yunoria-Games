-- =============================================================================
-- Yunoria Games – Migration G22: Namensfarben im Shop
-- Der eigene Name leuchtet in Ranglisten, Freundesliste, Gilde und Profil in einer Farbe
-- oder einem Farbverlauf. Gekauft mit kostenlosen Coins. Braucht G19 (Shop).
-- =============================================================================

alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items add constraint shop_items_kind_check
  check (kind in ('hair', 'eyes', 'hat', 'glasses', 'extra', 'banner', 'freeze', 'namecolor'));

alter table public.game_profiles add column if not exists name_color text not null default 'none';
alter table public.game_profiles drop constraint if exists game_profiles_name_color_format;
alter table public.game_profiles add constraint game_profiles_name_color_format check (name_color ~ '^[a-z]{1,20}$');

insert into public.shop_items (id, kind, price, min_level, sort) values
  ('cred', 'namecolor', 300, 1, 1), ('corange', 'namecolor', 300, 1, 2), ('cgold', 'namecolor', 400, 3, 3),
  ('cgreen', 'namecolor', 300, 1, 4), ('cteal', 'namecolor', 300, 1, 5), ('cblue', 'namecolor', 300, 1, 6),
  ('cpurple', 'namecolor', 400, 3, 7), ('cpink', 'namecolor', 400, 3, 8),
  ('csunset', 'namecolor', 1200, 10, 9), ('cocean', 'namecolor', 1200, 10, 10), ('ccandy', 'namecolor', 1200, 10, 11),
  ('crainbow', 'namecolor', 2500, 25, 12), ('cneon', 'namecolor', 3000, 40, 13)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, min_level = excluded.min_level, sort = excluded.sort;

create or replace function public.set_game_name_color(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not public.item_usable(uid, 'namecolor', coalesce(p_id, 'none')) then raise exception 'locked' using errcode = 'P0001'; end if;
  insert into public.game_profiles (user_id, name_color) values (uid, coalesce(p_id, 'none'))
    on conflict (user_id) do update set name_color = excluded.name_color, updated_at = now();
end; $$;
revoke all on function public.set_game_name_color(text) from public, anon;
grant execute on function public.set_game_name_color(text) to authenticated;

-- Shop-Übersicht: jetzt mit gewählter Namensfarbe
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
    'name_color', coalesce((select name_color from public.game_profiles where user_id = uid), 'none'),
    'items', (select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'price', price, 'min_level', min_level) order by kind, sort) from public.shop_items)
  );
end; $$;
revoke all on function public.my_shop() from public, anon;
grant execute on function public.my_shop() to authenticated;
