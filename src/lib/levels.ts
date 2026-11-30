/**
 * Level-Berechnung aus den Gesamt-XP (Yunoria Games).
 * Am Anfang geht es schnell (Level 2 nach 15 XP, also ein paar Minuten Spielen),
 * später braucht jedes Level deutlich mehr XP.
 * Gesamt-XP für Level L (n = L − 1): 15·n + 5·n(n−1)/2 + C·(n−1)·n·(2n−1)/6
 * C ist so gewählt, dass Level 100 genau bei 106.920 XP liegt – wie bei der alten Formel
 * (100 + (L − 1) × 20 pro Level). Die Gilden-Regel „ab Level 100“ in der Datenbank
 * (xp_for_level) bleibt dadurch unverändert gültig.
 * Level, Rang und Titel werden immer aus den XP berechnet und nie gespeichert.
 */
import { RANK_SYSTEMS, type RankSystemId } from "./ranks";

export const XP_PER_CHAPTER = 10;
export const MAX_LEVEL = 999;

/** Faktor für den steilen Teil – ergibt genau 106.920 XP für Level 100. */
const C = 81180 / 318549;

/** Gesamt-XP, ab denen man `level` erreicht (Level 1 = 0 XP). */
export function totalXpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return Math.round(15 * n + (5 * n * (n - 1)) / 2 + (C * (n - 1) * n * (2 * n - 1)) / 6);
}

/** XP, die man von Level `level` zu `level + 1` braucht. */
export function xpForLevelUp(level: number): number {
  return totalXpForLevel(level + 1) - totalXpForLevel(level);
}

export type LevelInfo = {
  level: number;
  /** XP innerhalb des aktuellen Levels */
  xpIntoLevel: number;
  /** XP, die das aktuelle Level insgesamt braucht */
  xpForNext: number;
  /** Fortschritt 0–1 */
  progress: number;
};

export function levelFromXp(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 1;
  while (level < MAX_LEVEL && totalXpForLevel(level + 1) <= xp) level++;
  const xpIntoLevel = xp - totalXpForLevel(level);
  const xpForNext = xpForLevelUp(level);
  return { level, xpIntoLevel, xpForNext, progress: level >= MAX_LEVEL ? 1 : xpIntoLevel / xpForNext };
}

/** Lese-Level von Yunoria Scans (alte Formel: 100 + (L − 1) × 20 XP pro Level) – für die Gruppen-Stufe. */
export function readingLevelFromXp(totalXp: number): number {
  const xp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 1;
  const total = (l: number) => (l - 1) * 100 + ((l - 1) * (l - 2) * 20) / 2;
  while (level < MAX_LEVEL && total(level + 1) <= xp) level++;
  return level;
}

/** Rang im gewählten System für ein Level – plus der nächste Rang (falls vorhanden). */
export function rankForLevel(system: RankSystemId, level: number) {
  const ranks = RANK_SYSTEMS[system].ranks;
  let index = 0;
  for (let i = 0; i < ranks.length; i++) if (level >= ranks[i].minLevel) index = i;
  return { current: ranks[index], next: ranks[index + 1] ?? null, index, total: ranks.length };
}
