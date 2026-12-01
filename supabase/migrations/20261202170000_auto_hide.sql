-- =============================================================================
-- Yunoria Games – Migration G21: Spiele bei vielen Meldungen automatisch vorläufig ausblenden
-- Melden 5 VERSCHIEDENE Konten (jeweils mindestens 3 Tage alt) innerhalb von 7 Tagen, dass ein
-- Spiel nicht lädt, kaputt oder unangemessen ist, wird es vorläufig versteckt, bis der Admin prüft.
-- Admin: „Freigeben“ (wieder sichtbar und künftig vor Auto-Ausblenden geschützt) oder
-- „Endgültig verstecken“ (dann über die normale Versteckt-Liste). Braucht G7 (game_reports).
-- =============================================================================

create table if not exists public.game_auto_hidden (
  game_key text primary key check (game_key ~ '^[a-z0-9:-]{1,80}$'),
  status text not null default 'hidden' check (status in ('hidden', 'kept')),
  reports integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.game_auto_hidden enable row level security;
drop policy if exists "game_auto_hidden_read" on public.game_auto_hidden;
create policy "game_auto_hidden_read" on public.game_auto_hidden for select to anon, authenticated using (true);
grant select on public.game_auto_hidden to anon, authenticated;

create or replace function public.game_auto_hide_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if new.reason = 'other' or new.resolved_at is not null then return new; end if;
  if exists (select 1 from public.game_auto_hidden where game_key = new.game_key) then return new; end if;
  select count(distinct r.user_id) into n
  from public.game_reports r join auth.users u on u.id = r.user_id
  where r.game_key = new.game_key and r.resolved_at is null and r.reason <> 'other'
    and r.created_at > now() - interval '7 days' and u.created_at < now() - interval '3 days';
  if n >= 5 then
    insert into public.game_auto_hidden (game_key, reports) values (new.game_key, n) on conflict do nothing;
  end if;
  return new;
end; $$;
drop trigger if exists game_auto_hide_check on public.game_reports;
create trigger game_auto_hide_check after insert or update on public.game_reports
  for each row execute function public.game_auto_hide_check();

-- Admin: freigeben (= sichtbar, Meldungen erledigt, künftig geschützt) oder Eintrag entfernen
create or replace function public.admin_auto_hidden_decide(p_key text, p_keep boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.game_reports set resolved_at = now() where game_key = p_key and resolved_at is null;
  if p_keep then
    update public.game_auto_hidden set status = 'kept' where game_key = p_key;
  else
    delete from public.game_auto_hidden where game_key = p_key;
  end if;
end; $$;
revoke all on function public.admin_auto_hidden_decide(text, boolean) from public, anon;
grant execute on function public.admin_auto_hidden_decide(text, boolean) to authenticated;
