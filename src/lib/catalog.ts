import "server-only";
import { withLocale, type Locale, tr } from "@/i18n/config";
import { activeSources, getPicks, hiddenIds, isHiddenIn, providerCatalog } from "@/lib/arcade/sources";
import { getCommunityCatalog } from "@/lib/arcade/community";
import type { ArcadeGame } from "@/lib/arcade/types";
import { OWN_GAMES_ENABLED, VISIBLE_GAMES, type GameInfo, type GameSlug } from "@/lib/games/registry";
import type { IconName } from "@/components/ui/icon";

/**
 * Ein gemeinsamer Spielekatalog für die ganze Seite: eigene Spiele („Originals“)
 * plus die handverlesenen Partner-Spiele (GamePix, GameDistribution, Playgama) in unseren eigenen Kategorien.
 */
export const SITE_CATEGORIES = ["action", "puzzle", "racing", "sports", "brain", "casual", "creative", "animals", "strategy"] as const;
export type SiteCategory = (typeof SITE_CATEGORIES)[number];

/** Sammlungen in der Seitenleiste neben den Kategorien */
const ALL_COLLECTIONS = ["new", "popular", "multiplayer", "originals"] as const;
export type Collection = (typeof ALL_COLLECTIONS)[number];
export const COLLECTIONS: readonly Collection[] = OWN_GAMES_ENABLED ? ALL_COLLECTIONS : ALL_COLLECTIONS.filter((c) => c !== "originals");

export const CATEGORY_ICON: Record<SiteCategory | Collection, IconName> = {
  new: "sparkles",
  popular: "fire",
  multiplayer: "friends",
  originals: "star",
  action: "lightning",
  puzzle: "puzzle",
  racing: "racing",
  sports: "soccer",
  brain: "brain",
  casual: "balloon",
  creative: "palette",
  animals: "paw",
  strategy: "chess",
};

/** Bunte Farbe je Kategorie (Symbol-Hintergrund in Seitenleiste und Überschriften) */
export const CATEGORY_TINT: Record<SiteCategory | Collection, string> = {
  new: "#facc15",
  popular: "#fb923c",
  multiplayer: "#38bdf8",
  originals: "#a78bfa",
  action: "#fb7185",
  puzzle: "#34d399",
  racing: "#60a5fa",
  sports: "#4ade80",
  brain: "#f472b6",
  casual: "#22d3ee",
  creative: "#fbbf24",
  animals: "#a3e635",
  strategy: "#c084fc",
};

const OWN_TO_SITE: Record<GameInfo["category"], SiteCategory> = {
  action: "action",
  puzzle: "puzzle",
  memory: "brain",
};

export type Tile =
  | {
      kind: "own";
      key: string;
      href: string;
      title: string;
      category: SiteCategory;
      slug: GameSlug;
      color: string;
      accent: string;
      tagline: string;
    }
  | {
      kind: "arcade";
      key: string;
      href: string;
      title: string;
      category: SiteCategory;
      icon: string;
      cover: string;
      published: number;
      description: string;
      game: ArcadeGame;
      /** Vom Admin mit „Aufnehmen“ empfohlen */
      featured?: boolean;
    };

export function isSiteCategory(v: string): v is SiteCategory {
  return (SITE_CATEGORIES as readonly string[]).includes(v);
}
export function isCollection(v: string): v is Collection {
  return (COLLECTIONS as readonly string[]).includes(v);
}

export function ownTiles(locale: Locale): Tile[] {
  return VISIBLE_GAMES.map((g) => ({
    kind: "own" as const,
    key: `own:${g.slug}`,
    href: withLocale(locale, `/play/${g.slug}`),
    title: tr(g.title, locale),
    category: OWN_TO_SITE[g.category],
    slug: g.slug,
    color: g.color,
    accent: g.accent,
    tagline: tr(g.tagline, locale),
  }));
}

/**
 * Partner-Spiele für die öffentliche Seite: ALLE Spiele beider Partner (abwechselnd gemischt),
 * die vom Admin empfohlenen („Aufnehmen“) ganz vorne. Versteckte Spiele fallen immer raus.
 */
export async function arcadeTiles(locale: Locale): Promise<Tile[]> {
  const active = activeSources();
  const [community, picks, hidden, ...catalogs] = await Promise.all([getCommunityCatalog(), getPicks(), hiddenIds(), ...active.map((s) => providerCatalog(s))]);
  // Community-Spiele gleich nach der Admin-Auswahl, damit neue Werke gesehen werden
  const featured = [...(picks ?? []).filter((g) => active.includes(g.source)), ...community];
  // „Empfohlen“-Markierung nur für die Admin-Auswahl, nicht für Community-Spiele
  const featuredIds = new Set((picks ?? []).map((g) => g.id));

  // Kataloge reißverschlussartig mischen, damit in jeder Reihe beide Partner vorkommen
  const mixed: ArcadeGame[] = [];
  const longest = Math.max(0, ...catalogs.map((c) => c.length));
  for (let i = 0; i < longest; i++) for (const c of catalogs) if (c[i]) mixed.push(c[i]);

  const seen = new Set<string>();
  const out: Tile[] = [];
  for (const g of [...featured, ...mixed]) {
    if (seen.has(g.id) || isHiddenIn(hidden, g.id)) continue;
    seen.add(g.id);
    out.push({
      kind: "arcade" as const,
      key: `${g.source}:${g.id}`,
      href: withLocale(locale, `/arcade/${g.id}`),
      title: g.title,
      category: g.category,
      icon: g.icon,
      cover: g.banner,
      published: g.published,
      description: g.description,
      game: g,
      featured: featuredIds.has(g.id),
    });
  }
  return out;
}

/** Alle Spiele: eigene zuerst, dann die Partner-Spiele */
export async function allTiles(locale: Locale): Promise<{ own: Tile[]; arcade: Tile[]; all: Tile[] }> {
  const own = ownTiles(locale);
  const arcade = await arcadeTiles(locale);
  return { own, arcade, all: [...own, ...arcade] };
}

export function newest(tiles: Tile[]): Tile[] {
  return [...tiles].filter((t) => t.kind === "arcade").sort((a, b) => (b.kind === "arcade" ? b.published : 0) - (a.kind === "arcade" ? a.published : 0));
}

/** Spiele, die man mit anderen spielen kann (Mehrspieler, 2 Spieler, .io) */
export function multiplayer(tiles: Tile[]): Tile[] {
  return tiles.filter((t) => t.kind === "arcade" && t.game.multiplayer);
}

export function byCategory(tiles: Tile[], cat: SiteCategory): Tile[] {
  return tiles.filter((t) => t.category === cat);
}

/** Tiles für eine Seitenleisten-Seite (Kategorie oder Sammlung) */
export function forListing(slug: SiteCategory | Collection, data: { own: Tile[]; arcade: Tile[]; all: Tile[] }): Tile[] {
  if (slug === "originals") return data.own;
  if (slug === "new") return newest(data.all);
  if (slug === "popular") return data.all;
  if (slug === "multiplayer") return multiplayer(data.all);
  return byCategory(data.all, slug);
}

export function searchTiles(tiles: Tile[], q: string): Tile[] {
  return rankSearch(tiles, q);
}

/**
 * Suche nach Titel, die besten Treffer zuerst: Titel beginnt mit dem Suchwort →
 * ein Wort im Titel beginnt damit → kommt irgendwo vor. Mehrere Wörter müssen alle vorkommen.
 */
export function rankSearch(tiles: Tile[], q: string): Tile[] {
  const needle = q.trim().toLowerCase().replace(/\s+/g, " ");
  if (needle.length < 2) return [];
  const words = needle.split(" ");
  const wordStart = new RegExp(`(^|[^a-z0-9])${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  const scored: { t: Tile; s: number }[] = [];
  for (const t of tiles) {
    const title = t.title.toLowerCase();
    if (!words.every((w) => title.includes(w))) continue;
    const s = title.startsWith(needle) ? 0 : wordStart.test(title) ? 1 : 2;
    scored.push({ t, s });
  }
  return scored.sort((a, b) => a.s - b.s || a.t.title.length - b.t.title.length).map((x) => x.t);
}
