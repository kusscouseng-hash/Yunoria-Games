import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Locale } from "@/i18n/config";
import { allTiles, type Tile } from "@/lib/catalog";
import { createPublicClient } from "@/lib/supabase/public";

/** Heutiges Datum in deutscher Zeit (JJJJ-MM-TT) */
function berlinDay(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/**
 * Spiel des Tages: aus den ersten (beliebten/empfohlenen) Spielen per Datum ausgewählt,
 * in der Datenbank festgehalten (Migration G14) – für alle gleich. bonus = doppelte XP aktiv.
 */
export async function getGameOfDay(locale: Locale): Promise<{ tile: Tile; bonus: boolean } | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("game-of-day");
  const { arcade } = await allTiles(locale);
  const pool = arcade.slice(0, 150);
  if (!pool.length) return null;
  const day = berlinDay();
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const candidate = pool[h % pool.length];
  const key = candidate.kind === "arcade" ? candidate.game.id.toLowerCase() : "";
  const { data, error } = await createPublicClient().rpc("ensure_game_of_day", { p_key: key });
  if (error || typeof data !== "string") return { tile: candidate, bonus: false };
  const chosen = arcade.find((t) => t.kind === "arcade" && t.game.id.toLowerCase() === data);
  return chosen ? { tile: chosen, bonus: true } : { tile: candidate, bonus: false };
}
