import type { IconName } from "@/components/ui/icon";

/**
 * Abzeichen – werden aus Zahlen berechnet (badge_stats in der Datenbank), nichts wird extra gespeichert.
 * Jede Stufe: Bronze → Silber → Gold.
 */
export type BadgeStats = {
  games: number;
  minutes: number;
  best_streak: number;
  favorites: number;
  ratings: number;
  in_guild: boolean;
};

export const BADGES = [
  { id: "explorer", icon: "compass", stat: "games", goals: [5, 25, 100] },
  { id: "marathon", icon: "stopwatch", stat: "minutes", goals: [60, 600, 3000] },
  { id: "streak", icon: "fire", stat: "best_streak", goals: [3, 7, 30] },
  { id: "collector", icon: "heart", stat: "favorites", goals: [5, 20, 50] },
  { id: "critic", icon: "thumbs-up", stat: "ratings", goals: [5, 25, 100] },
  { id: "team", icon: "shield", stat: "in_guild", goals: [1] },
] as const;

export type BadgeId = (typeof BADGES)[number]["id"];
export const TIERS = ["bronze", "silver", "gold"] as const;
export type Tier = (typeof TIERS)[number];

export type BadgeState = {
  id: BadgeId;
  icon: IconName;
  /** erreichte Stufe (null = noch keine) */
  tier: Tier | null;
  value: number;
  /** nächstes Ziel (null = alles geschafft) */
  next: number | null;
};

export function badgeStates(stats: BadgeStats): BadgeState[] {
  return BADGES.map((b) => {
    const raw = stats[b.stat];
    const value = typeof raw === "boolean" ? (raw ? 1 : 0) : Number(raw) || 0;
    const reached = b.goals.filter((g) => value >= g).length;
    // Ein-Stufen-Abzeichen (Gilde) gilt gleich als Gold
    const tier: Tier | null = reached === 0 ? null : b.goals.length === 1 ? "gold" : TIERS[reached - 1];
    const next = reached < b.goals.length ? b.goals[reached] : null;
    return { id: b.id, icon: b.icon, tier, value, next };
  });
}

export const TIER_COLOR: Record<Tier, string> = {
  bronze: "#d08b4c",
  silver: "#cbd5e1",
  gold: "#facc15",
};
