/**
 * Profilrahmen und Titel – Freischalt-Regeln (gleich wie cosmetic_unlocked in Migration G9).
 * Die Datenbank prüft beim Speichern selbst; hier nur für die Anzeige.
 */
import type { BadgeStats } from "./badges";

export type Requirement =
  | { kind: "none" }
  | { kind: "level"; n: number }
  | { kind: "streak"; n: number }
  | { kind: "games"; n: number }
  | { kind: "minutes"; n: number }
  | { kind: "ratings"; n: number }
  | { kind: "favorites"; n: number }
  | { kind: "guild" }
  | { kind: "event"; id: "winter" | "spring" | "summer" | "halloween" };

export const FRAMES = [
  { id: "none", req: { kind: "none" } },
  { id: "bronze", req: { kind: "level", n: 5 } },
  { id: "silver", req: { kind: "level", n: 15 } },
  { id: "gold", req: { kind: "level", n: 30 } },
  { id: "emerald", req: { kind: "level", n: 50 } },
  { id: "diamond", req: { kind: "level", n: 75 } },
  { id: "rainbow", req: { kind: "level", n: 100 } },
  { id: "flame", req: { kind: "streak", n: 7 } },
  { id: "explorer", req: { kind: "games", n: 25 } },
  { id: "frost", req: { kind: "event", id: "winter" } },
  { id: "blossom", req: { kind: "event", id: "spring" } },
  { id: "sunny", req: { kind: "event", id: "summer" } },
  { id: "pumpkin", req: { kind: "event", id: "halloween" } },
] as const satisfies readonly { id: string; req: Requirement }[];

export const TITLES = [
  { id: "rookie", req: { kind: "none" }, color: "#64748b" },
  { id: "player", req: { kind: "level", n: 5 }, color: "#0ea5e9" },
  { id: "pro", req: { kind: "level", n: 20 }, color: "#8b5cf6" },
  { id: "legend", req: { kind: "level", n: 50 }, color: "#f59e0b" },
  { id: "champion", req: { kind: "level", n: 100 }, color: "#ef4444" },
  { id: "explorer", req: { kind: "games", n: 25 }, color: "#06b6d4" },
  { id: "marathon", req: { kind: "minutes", n: 600 }, color: "#a855f7" },
  { id: "critic", req: { kind: "ratings", n: 25 }, color: "#10b981" },
  { id: "collector", req: { kind: "favorites", n: 20 }, color: "#ec4899" },
  { id: "onfire", req: { kind: "streak", n: 7 }, color: "#f97316" },
  { id: "teamplayer", req: { kind: "guild" }, color: "#3b82f6" },
  { id: "snowstar", req: { kind: "event", id: "winter" }, color: "#0ea5e9" },
  { id: "springhunter", req: { kind: "event", id: "spring" }, color: "#db2777" },
  { id: "summerstar", req: { kind: "event", id: "summer" }, color: "#ea580c" },
  { id: "spooky", req: { kind: "event", id: "halloween" }, color: "#7c3aed" },
] as const satisfies readonly { id: string; req: Requirement; color: string }[];

export type FrameId = (typeof FRAMES)[number]["id"];
export type TitleId = (typeof TITLES)[number]["id"];

export function isFrameId(v: unknown): v is FrameId {
  return FRAMES.some((f) => f.id === v);
}
export function isTitleId(v: unknown): v is TitleId {
  return TITLES.some((t) => t.id === v);
}
export function titleColor(id: TitleId): string {
  return TITLES.find((t) => t.id === id)?.color ?? "#64748b";
}

/** Ist eine Bedingung erfüllt? */
/** events = Events, deren letzte Stufe man schon einmal geschafft hat */
export function meets(req: Requirement, level: number, s: BadgeStats | null, events: readonly string[] = []): boolean {
  switch (req.kind) {
    case "none":
      return true;
    case "level":
      return level >= req.n;
    case "streak":
      return (s?.best_streak ?? 0) >= req.n;
    case "games":
      return (s?.games ?? 0) >= req.n;
    case "minutes":
      return (s?.minutes ?? 0) >= req.n;
    case "ratings":
      return (s?.ratings ?? 0) >= req.n;
    case "favorites":
      return (s?.favorites ?? 0) >= req.n;
    case "guild":
      return Boolean(s?.in_guild);
    case "event":
      return events.includes(req.id);
  }
}
