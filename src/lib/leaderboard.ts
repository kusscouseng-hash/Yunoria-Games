import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { guildTagsFor, getGuildBoard, type GuildTagInfo } from "@/lib/guilds/queries";

export type Period = "weekly" | "monthly" | "all";
export const PERIODS: Period[] = ["weekly", "monthly", "all"];

export function toPeriod(v: unknown): Period {
  return PERIODS.includes(v as Period) ? (v as Period) : "weekly";
}

/**
 * Spieler-Rangliste für einen Zeitraum – für alle Besucher gleich, deshalb zwischengespeichert
 * (höchstens etwa eine Minute alt). Der Wechsel zwischen Woche/Monat/Gesamt muss so nicht
 * jedes Mal die Datenbank fragen.
 */
export async function getPlayerBoard(period: Period) {
  "use cache";
  cacheLife("minutes");
  cacheTag("leaderboard");
  const supabase = createPublicClient();
  const { data } = await supabase.rpc("game_leaderboard", { p_period: period, p_limit: 100 });
  const rows = data ?? [];
  const ids = rows.map((r) => r.user_id);
  const [tags, profs, games] = await Promise.all([
    guildTagsFor(ids),
    ids.length ? supabase.from("profiles").select("*").in("id", ids) : Promise.resolve({ data: [] as { id: string; is_owner?: boolean }[] }),
    // "*": funktioniert auch vor Migration G9 (dann ohne Rahmen/Titel)
    ids.length ? supabase.from("game_profiles").select("*").in("user_id", ids) : Promise.resolve({ data: [] }),
  ]);
  const looks: Record<string, { frame: string | null; title: string | null; avatar: unknown; nameColor: string | null }> = {};
  for (const g of (games.data ?? []) as { user_id: string; frame?: string; title?: string | null; avatar?: unknown; name_color?: string | null }[])
    looks[g.user_id] = { frame: g.frame ?? null, title: g.title ?? null, avatar: g.avatar ?? null, nameColor: g.name_color ?? null };
  // Nur einfache Werte zurückgeben (zwischenspeicherbar)
  const guilds: Record<string, GuildTagInfo> = Object.fromEntries(tags);
  const owners = (profs.data ?? []).filter((p) => p.is_owner).map((p) => p.id);
  return { rows, guilds, owners, looks };
}

/** Gilden-Rangliste für einen Zeitraum, ebenfalls zwischengespeichert. */
export async function getCachedGuildBoard(period: Period) {
  "use cache";
  cacheLife("minutes");
  cacheTag("leaderboard");
  return getGuildBoard(period, 50);
}

/** Lädt die anderen Zeiträume schon im Hintergrund vor, damit der Wechsel sofort geht. */
export function warmBoards(current: Period, kind: "players" | "guilds") {
  for (const p of PERIODS) {
    if (p === current) continue;
    void (kind === "players" ? getPlayerBoard(p) : getCachedGuildBoard(p)).catch(() => {});
  }
}
