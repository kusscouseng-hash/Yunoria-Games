-- =============================================================================
-- Yunoria Games – Migration G13: Spiele von der Community
-- Angemeldete Entwickler reichen ein eigenes Browser-Spiel per Link ein (gehostet bei
-- itch.io, GitHub Pages, Netlify, Vercel oder Cloudflare Pages – kein fremder Code auf
-- unserem Server). Sie bestätigen, dass sie alle Rechte besitzen. Erst nach Prüfung und
-- Freigabe durch einen Admin erscheint das Spiel für alle.
-- =============================================================================

create table if not exists public.community_games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 60),
  description text not null default '' check (char_length(description) <= 600),
  category text not null check (category in ('action', 'puzzle', 'racing', 'sports', 'brain', 'casual', 'creative', 'animals', 'strategy')),
  embed_url text not null check (embed_url ~ '^https://([a-z0-9-]+\.)*(itch\.io|itch\.zone|github\.io|netlify\.app|vercel\.app|pages\.dev)(/[^\s<>"'']*)?$'),
  cover_url text not null check (cover_url ~ '^https://[^\s<>"'']+$' and char_length(cover_url) <= 500),
  portrait boolean not null default false,
  proof_url text check (proof_url is null or (proof_url ~ '^https://[^\s<>"'']+$' and char_length(proof_url) <= 500)),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (review_note is null or char_length(review_note) <= 300),
  rights_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists community_games_status on public.community_games (status, reviewed_at desc);
alter table public.community_games enable row level security;
drop policy if exists "community_games_public_approved" on public.community_games;
create policy "community_games_public_approved" on public.community_games for select to anon, authenticated using (status = 'approved');
drop policy if exists "community_games_owner_reads" on public.community_games;
create policy "community_games_owner_reads" on public.community_games for select to authenticated using (owner_id = auth.uid());
drop policy if exists "community_games_admin_reads" on public.community_games;
create policy "community_games_admin_reads" on public.community_games for select to authenticated using (public.is_admin());
grant select on public.community_games to anon, authenticated;

-- Einreichen (höchstens 3 offene Einreichungen pro Konto, höchstens 10 pro Tag)
create or replace function public.submit_community_game(
  p_title text, p_description text, p_category text, p_embed_url text, p_cover_url text,
  p_portrait boolean, p_proof_url text, p_rights boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  base text;
  s text;
  n integer := 1;
  gid uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not coalesce(p_rights, false) then raise exception 'rights_required' using errcode = 'P0001'; end if;
  if (select count(*) from public.community_games where owner_id = uid and status = 'pending') >= 3 then
    raise exception 'too_many_pending' using errcode = 'P0001';
  end if;
  if (select count(*) from public.community_games where owner_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  base := left(trim(both '-' from regexp_replace(lower(btrim(coalesce(p_title, ''))), '[^a-z0-9]+', '-', 'g')), 50);
  if char_length(base) < 3 then base := 'game-' || substr(md5(random()::text), 1, 6); end if;
  s := base;
  while exists (select 1 from public.community_games where slug = s) loop
    n := n + 1;
    s := base || '-' || n;
  end loop;
  insert into public.community_games (slug, owner_id, title, description, category, embed_url, cover_url, portrait, proof_url)
  values (s, uid, btrim(p_title), btrim(coalesce(p_description, '')), p_category, btrim(p_embed_url), btrim(p_cover_url),
          coalesce(p_portrait, false), nullif(btrim(coalesce(p_proof_url, '')), ''))
  returning id into gid;
  return gid;
end; $$;
revoke all on function public.submit_community_game(text, text, text, text, text, boolean, text, boolean) from public, anon;
grant execute on function public.submit_community_game(text, text, text, text, text, boolean, text, boolean) to authenticated;

-- Eigene Einreichung zurückziehen (nur solange sie noch geprüft wird)
create or replace function public.withdraw_community_game(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  delete from public.community_games where id = p_id and owner_id = auth.uid() and status = 'pending';
end; $$;
revoke all on function public.withdraw_community_game(uuid) from public, anon;
grant execute on function public.withdraw_community_game(uuid) to authenticated;

-- Admin: freigeben, ablehnen (mit Begründung) oder wieder offline nehmen
create or replace function public.review_community_game(p_id uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('approved', 'rejected', 'pending') then raise exception 'invalid_status' using errcode = 'P0001'; end if;
  update public.community_games
    set status = p_status, review_note = nullif(left(btrim(coalesce(p_note, '')), 300), ''), reviewed_at = now()
    where id = p_id;
end; $$;
revoke all on function public.review_community_game(uuid, text, text) from public, anon;
grant execute on function public.review_community_game(uuid, text, text) to authenticated;
