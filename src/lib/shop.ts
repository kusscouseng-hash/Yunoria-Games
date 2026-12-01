/**
 * Shop & Avatar-Baukasten – Aussehen der Teile (Preise kommen aus der Datenbank, Migration G19).
 * Coins sind kostenlos und nur durch Spielen zu verdienen.
 */

/**
 * Avatar-Baukasten an/aus. Vorerst AUS (die Figuren wirkten zu sehr nach KI).
 * Alles bleibt im Hintergrund erhalten: Datenbank, gekaufte Teile, gespeicherte Avatare,
 * Zeichnungen. Auf true stellen → Baukasten, Avatar-Teile im Shop und gebaute Avatare sind wieder da.
 */
export const AVATAR_BUILDER = false;

/** Arten, die zum Avatar gehören (bei ausgeschaltetem Baukasten im Shop versteckt) */
export const AVATAR_ITEM_KINDS = ["hair", "eyes", "hat", "glasses", "extra"] as const;

export const ITEM_KINDS = ["hair", "eyes", "hat", "glasses", "extra", "banner", "namecolor", "freeze"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export type ShopItem = { id: string; kind: ItemKind; price: number | null; min_level: number };
export type ShopState = {
  coins: number;
  level: number;
  freezes: number;
  owned: string[];
  admin: boolean;
  avatar: AvatarCfg | null;
  banner: string;
  name_color?: string;
  items: ShopItem[];
};

export const SKINS = ["#fde0c5", "#f8c9a0", "#e9b083", "#c98b5e", "#9c6a43", "#6b4630"] as const;
export const HAIR_COLORS = ["#2b1d14", "#5a3825", "#a0673a", "#e6b863", "#f1e0b0", "#d9483b", "#ec4899", "#8b5cf6", "#3b82f6", "#22c55e"] as const;
export const BGS = ["#fde68a", "#bfdbfe", "#c7f9cc", "#fbcfe8", "#ddd6fe", "#fed7aa", "#a5f3fc", "#e5e7eb"] as const;
export const SHIRTS = ["#f59e0b", "#3b82f6", "#22c55e", "#ec4899", "#8b5cf6", "#f97316", "#06b6d4", "#64748b"] as const;
export const MOUTHS = 5;

export type AvatarCfg = {
  skin: number;
  hairColor: number;
  bg: number;
  mouth: number;
  hair: string;
  eyes: string;
  hat: string;
  glasses: string;
  extra: string;
};

export const DEFAULT_AVATAR: AvatarCfg = { skin: 1, hairColor: 1, bg: 1, mouth: 0, hair: "short", eyes: "dots", hat: "none", glasses: "none", extra: "none" };

const IDS: Record<Exclude<ItemKind, "banner" | "freeze" | "namecolor">, readonly string[]> = {
  hair: ["none", "short", "long", "bob", "bald", "sidepart", "spiky", "curly", "ponytail", "bun", "twintails", "mohawk", "afro"],
  eyes: ["dots", "happy", "sleepy", "wink", "sparkle", "stars"],
  hat: ["none", "cap", "beanie", "bow", "headphones", "catears", "wizard", "crown"],
  glasses: ["none", "round", "square", "shades", "stargl", "monocle", "pixel"],
  extra: ["none", "blush", "freckles", "bandage", "earring", "halo"],
};

const int = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const pick = (v: unknown, kind: keyof typeof IDS) => (typeof v === "string" && IDS[kind].includes(v) ? v : null);

/** Gespeicherten Avatar prüfen (unbekannte Werte → null = normales Profilbild) */
export function parseAvatar(raw: unknown): AvatarCfg | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const skin = int(r.skin, SKINS.length - 1);
  const hairColor = int(r.hairColor, HAIR_COLORS.length - 1);
  const bg = int(r.bg, BGS.length - 1);
  const mouth = int(r.mouth, MOUTHS - 1);
  const hair = pick(r.hair, "hair");
  const eyes = pick(r.eyes, "eyes");
  if (skin === null || hairColor === null || bg === null || mouth === null || !hair || !eyes) return null;
  return { skin, hairColor, bg, mouth, hair, eyes, hat: pick(r.hat, "hat") ?? "none", glasses: pick(r.glasses, "glasses") ?? "none", extra: pick(r.extra, "extra") ?? "none" };
}

/** Profil-Hintergründe als CSS-Farbverläufe (keine Bilder) */
const STARS =
  "radial-gradient(1.5px 1.5px at 12% 30%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 30% 70%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 55% 20%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 72% 60%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 88% 35%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 45% 85%, #fff 50%, transparent 51%)";
export const BANNERS: Record<string, string> = {
  sunset: "linear-gradient(135deg, #f97316, #ec4899 55%, #8b5cf6)",
  ocean: "linear-gradient(135deg, #38bdf8, #2563eb 55%, #1e3a8a)",
  forest: "linear-gradient(135deg, #4ade80, #15803d 55%, #064e3b)",
  candy: "linear-gradient(135deg, #f9a8d4, #c4b5fd 50%, #a5f3fc)",
  galaxy: `${STARS}, radial-gradient(circle at 70% 30%, #6d28d9, #1e1b4b 60%, #0f172a)`,
  aurora: "linear-gradient(120deg, #0f172a, #22d3ee 30%, #a78bfa 55%, #34d399 80%, #0f172a)",
  lava: "linear-gradient(160deg, #fde047, #f97316 30%, #dc2626 60%, #450a0a)",
  gold: "linear-gradient(135deg, #fef3c7, #fbbf24 35%, #b45309 70%, #fde68a)",
  cosmos: `${STARS}, linear-gradient(135deg, #0f172a, #7c3aed 55%, #ec4899)`,
  champion: "repeating-linear-gradient(45deg, rgba(255,255,255,.14) 0 12px, transparent 12px 24px), linear-gradient(135deg, #facc15, #f97316 60%, #dc2626)",
};
export function bannerStyle(id: string | null | undefined): string | null {
  return id && id !== "none" ? (BANNERS[id] ?? null) : null;
}

/** Namensfarben: Farbe, Farbverlauf oder leuchtend */
export const NAME_COLORS: Record<string, { color?: string; gradient?: string; glow?: string }> = {
  cred: { color: "#ef4444" },
  corange: { color: "#f97316" },
  cgold: { color: "#d4a017" },
  cgreen: { color: "#16a34a" },
  cteal: { color: "#0d9488" },
  cblue: { color: "#2563eb" },
  cpurple: { color: "#9333ea" },
  cpink: { color: "#db2777" },
  csunset: { gradient: "linear-gradient(90deg, #f97316, #ec4899, #8b5cf6)" },
  cocean: { gradient: "linear-gradient(90deg, #06b6d4, #2563eb, #4f46e5)" },
  ccandy: { gradient: "linear-gradient(90deg, #ec4899, #a855f7, #06b6d4)" },
  crainbow: { gradient: "linear-gradient(90deg, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #a855f7)" },
  cneon: { color: "#22d3ee", glow: "#22d3ee" },
};

/** Artikel, die man nur über den Saison-Pass bzw. als Wochen-Champion bekommt */
export const SPECIAL_SOURCE: Record<string, "pass" | "champion"> = { crown: "pass", pixel: "pass", cosmos: "pass", champion: "champion" };

/** Darf man es benutzen? (kostenlos, gekauft/verdient, Admin) */
export function canUse(state: Pick<ShopState, "owned" | "admin" | "items">, id: string): boolean {
  if (id === "none") return true;
  if (state.admin || state.owned.includes(id)) return true;
  return state.items.some((i) => i.id === id && i.price === 0);
}

/** Besondere Level, bei denen das Level-Up-Fenster einen Teilen-Knopf mit fertigem Bild zeigt */
export const SHARE_LEVELS = [10, 20, 30, 50, 100] as const;
