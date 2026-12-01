import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArcadePlayer } from "@/components/arcade/arcade-player";
import { GameActions } from "@/components/arcade/game-actions";
import { ReportButton } from "@/components/arcade/report-button";
import { GameOfDayBadge } from "@/components/engage/game-of-day";
import { siteConfig } from "@/config/site";
import type { RatingSummary } from "@/lib/arcade/actions";
import { createClient } from "@/lib/supabase/server";
import { GamePageLayout, recommend } from "@/components/tiles/game-page-layout";
import { TileRow } from "@/components/tiles/tile-grids";
import { withLocale, type Locale, languageAlternates } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { arcadeEmbedUrl, findArcadeGame, gameProvider } from "@/lib/arcade/sources";
import type { ArcadeGame } from "@/lib/arcade/types";
import { CATEGORY_ICON, allTiles, byCategory, type Tile } from "@/lib/catalog";

async function findGame(locale: Locale, id: string) {
  const data = await allTiles(locale);
  const listed = data.arcade.find((t) => t.kind === "arcade" && t.game.id === id);
  if (listed && listed.kind === "arcade") return { tile: listed, data };
  // Nicht in der Auswahl (alter Link oder Vorschau im Admin-Bereich) → direkt beim Anbieter suchen
  const game = await findArcadeGame(id);
  if (!game) return null;
  const tile: Extract<Tile, { kind: "arcade" }> = {
    kind: "arcade",
    key: `${game.source}:${game.id}`,
    href: withLocale(locale, `/arcade/${game.id}`),
    title: game.title,
    category: game.category,
    icon: game.icon,
    cover: game.banner,
    published: game.published,
    description: game.description,
    game,
  };
  return { tile, data };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/arcade/[game]">): Promise<Metadata> {
  const { game } = await params;
  const { locale, dict } = await getDictionary();
  const found = await findGame(locale, game);
  if (!found) return {};
  const t = found.tile;
  const description = (t.description || dict.meta.playFree.replace("{title}", t.title)).slice(0, 300);
  const path = `/${locale}/arcade/${t.game.id}`;
  return {
    title: t.title,
    description,
    alternates: { canonical: path, languages: languageAlternates(`/arcade/${t.game.id}`) },
    openGraph: { type: "website", url: path, title: t.title, description, images: [{ url: t.cover, alt: t.title }] },
    twitter: { card: "summary_large_image", title: t.title, description, images: [t.cover] },
  };
}

export default function ArcadeGamePage({ params }: PageProps<"/[lang]/arcade/[game]">) {
  return (
    <Suspense fallback={<div className="m-4 aspect-[4/3] max-h-[75vh] animate-pulse rounded-3xl bg-surface" />}>
      <GameBody params={params} />
    </Suspense>
  );
}

async function GameBody({ params }: { params: PageProps<"/[lang]/arcade/[game]">["params"] }) {
  const { game: id } = await params;
  const { locale, dict } = await getDictionary();
  const found = await findGame(locale, id);
  if (!found) notFound();
  const { tile, data } = found;
  const b = dict.browse;
  const t = dict.arcade;
  const catLabel = b.categories[tile.category];
  const more = byCategory(data.all, tile.category).filter((x) => x.key !== tile.key).slice(12, 30);

  return (
    <GamePageLayout
      tile={tile}
      subtitle={`${catLabel} · ${(tile.game.creator ? t.byCreator.replace("{name}", tile.game.creator) + " · " : "") + t.provider.replace("{provider}", gameProvider(tile.game).name)}`}
      player={
        <>
          <Suspense fallback={null}>
            <GameOfDayBadge locale={locale} gameId={tile.game.id} dict={dict} />
          </Suspense>
          <Player game={tile.game} locale={locale} dict={dict} />
        </>
      }
      recommended={recommend(tile, data.all)}
      recommendedTitle={b.recommended}
      originalLabel={b.original}
      stageLabels={b.stage}
      actions={
        <Suspense fallback={<div className="h-9" />}>
          <Actions game={tile.game} locale={locale} dict={dict} />
        </Suspense>
      }
    >
      {tile.description && (
        <section className="max-w-3xl rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-subtle">{b.about}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{tile.description}</p>
        </section>
      )}
      <TileRow
        title={b.moreLikeThis}
        icon={CATEGORY_ICON[tile.category]}
        href={withLocale(locale, `/c/${tile.category}`)}
        showAll={b.showAll}
        prevLabel={b.prev}
        nextLabel={b.next}
        tiles={more}
        originalLabel={b.original}
      />
    </GamePageLayout>
  );
}

/** Favorit, Daumen und Teilen – mit dem Stand des angemeldeten Spielers */
async function Actions({ game, locale, dict }: { game: ArcadeGame; locale: Locale; dict: Dictionary }) {
  const g = dict.engage;
  const key = game.id.toLowerCase();
  const here = withLocale(locale, `/arcade/${game.id}`);
  const user = await getCurrentUser();
  const supabase = await createClient();
  const [ratingRes, favRes] = await Promise.all([
    supabase.rpc("game_rating", { p_key: key }),
    user ? supabase.from("game_favorites").select("game_key").eq("user_id", user.id).eq("game_key", key).maybeSingle() : null,
  ]);
  const rating = (ratingRes.data as RatingSummary | null) ?? { up: 0, down: 0, mine: 0 };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
    <GameActions
      gameKey={key}
      title={game.title}
      url={`${siteConfig.url}${here}`}
      signedIn={Boolean(user)}
      loginHref={`${withLocale(locale, "/login")}?next=${encodeURIComponent(here)}`}
      initialFav={Boolean(favRes?.data)}
      initialRating={rating}
      labels={{
        favorite: g.favorite,
        unfavorite: g.unfavorite,
        like: g.like,
        dislike: g.dislike,
        share: g.share,
        copied: g.copied,
        signInToUse: g.signInToUse,
      }}
    />
    <ReportButton gameKey={key} signedIn={Boolean(user)} loginHref={`${withLocale(locale, "/login")}?next=${encodeURIComponent(here)}`} labels={g.report} />
    </div>
  );
}

async function Player({ game, locale, dict }: { game: ArcadeGame; locale: Locale; dict: Dictionary }) {
  const t = dict.arcade;
  const user = await getCurrentUser();
  const here = withLocale(locale, `/arcade/${game.id}`);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const src = arcadeEmbedUrl(game, `${proto}://${host}${here}`);
  if (!src) notFound();
  const provider = gameProvider(game);
  return (
    <ArcadePlayer
      src={src}
      gameKey={game.id.toLowerCase()}
      title={game.title}
      width={game.width}
      height={game.height}
      signedIn={Boolean(user)}
      loginHref={`${withLocale(locale, "/login")}?next=${encodeURIComponent(here)}`}
      privacyUrl={provider.privacyUrl}
      t={{
        consentTitle: t.consentTitle,
        consentText: t.consentText.replaceAll("{provider}", provider.name),
        consentButton: t.consentButton,
        privacyLink: t.privacyLink.replaceAll("{provider}", provider.name),
        xpInfo: t.xpInfo,
        xpGained: t.xpGained,
        capReached: t.capReached,
        signInForXp: t.signInForXp,
        signIn: t.signIn,
      }}
    />
  );
}
