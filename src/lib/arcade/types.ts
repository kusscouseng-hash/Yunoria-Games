/**
 * Gemeinsame Form für eingebettete Spiele fremder Anbieter (GamePix, GameDistribution, Playgama).
 * Die Anbieter-Dateien bringen ihre Spiele in diese Form und ordnen sie gleich einer
 * unserer Kategorien zu.
 */
/** cm = Spiele von der Community (eingereicht und vom Admin freigegeben) */
export const ARCADE_SOURCES = ["gpx", "gd", "pg", "cm"] as const;
export type ArcadeSource = (typeof ARCADE_SOURCES)[number];

/** Unsere eigenen Kategorien (müssen zu SITE_CATEGORIES in src/lib/catalog.ts passen) */
export type ArcadeCategory = "action" | "puzzle" | "racing" | "sports" | "brain" | "casual" | "creative" | "animals" | "strategy";

export type ArcadeGame = {
  source: ArcadeSource;
  /** Teil der Adresse /arcade/<id> – bei GamePix der Namespace, bei GameDistribution „gd-<md5>“ */
  id: string;
  title: string;
  description: string;
  category: ArcadeCategory;
  width: number;
  height: number;
  /** Breites Vorschaubild */
  banner: string;
  /** Quadratisches Vorschaubild */
  icon: string;
  /** Zeitpunkt für „Neu“ (ms) */
  published: number;
  /** Mit anderen spielbar (Mehrspieler, 2 Spieler, .io) – für „Mit Freunden spielen“ */
  multiplayer?: boolean;
  /** Nur Community-Spiele: Adresse zum Einbetten und Name des Entwicklers */
  embed?: string;
  creator?: string;
};

export function isArcadeSource(v: string): v is ArcadeSource {
  return (ARCADE_SOURCES as readonly string[]).includes(v);
}

/** Name und Datenschutz-Link je Anbieter (für den Hinweis vor dem Laden) */
export const PROVIDERS: Record<ArcadeSource, { name: string; privacyUrl: string; imageHost: string }> = {
  gpx: {
    name: "GamePix",
    privacyUrl: "https://www.iubenda.com/privacy-policy/64038034/cookie-policy",
    imageHost: "https://img.gamepix.com/",
  },
  pg: {
    name: "Playgama",
    privacyUrl: "https://playgama.com/confidential",
    imageHost: "https://static.playgama.com/",
  },
  cm: {
    name: "Community",
    privacyUrl: "",
    imageHost: "https://",
  },
  gd: {
    name: "GameDistribution",
    privacyUrl: "https://www.azerion.com/privacy-policy/",
    imageHost: "https://img.gamedistribution.com/",
  },
};

/**
 * Nur Glücksspiel bleibt draußen (in Deutschland ohne Lizenz verboten, Glücksspielstaatsvertrag).
 * Alle anderen Spiele dürfen rein – ausgesucht wird ohnehin von Hand im Admin-Bereich.
 */
export const BLOCKED_WORDS = /\b(casino\w*|gambl\w*|slots?|slot machine|poker|roulette|blackjack|betting|jackpot)\b/i;

/** Schlagwörter der Anbieter für Mehrspieler-Spiele */
export const MULTI_TAG = /^(multiplayer|multi-player|two-player|2-player|2 player|2 players|two player|io|\.io|pvp|1v1|co-?op|local multiplayer)$/i;
/** Hinweise im Titel/in der Beschreibung (wenn der Anbieter keine Schlagwörter liefert) */
export const MULTI_TEXT = /\b(2[- ]?players?|two[- ]players?|multiplayer|multi-player|1v1|pvp|play with (a )?friends?|against (a )?friend)\b|\.io\b/i;

/** Fallback-Kategorie für Spiele, deren Anbieter-Kategorie wir nicht kennen */
export function guessCategory(text: string): ArcadeCategory {
  if (/shoot|sniper|gun|war|army|battle|fight|zombie|horror|stickman|\.io|\bio\b|action|ninja|tank|craft/i.test(text)) return "action";
  if (/race|racing|car|drift|moto|bike|truck/i.test(text)) return "racing";
  if (/puzzle|match|merge|block|word|mahjong|jigsaw/i.test(text)) return "puzzle";
  if (/ball|soccer|football|basket|golf|sport/i.test(text)) return "sports";
  return "casual";
}
