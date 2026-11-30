import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { isGameRankSystem } from "@/lib/game-ranks";
import type { GuildColor, GuildRow } from "@/lib/supabase/database.types";

/**
 * Gruppen-Stufen (Migration G8, gilt auch für Yunoria Scans):
 * ab Level 25 Trupp (5), ab 50 Clan (10), ab 100 Gilde (25). Die Stufe hängt am Anführer.
 */
export const GUILD_TIERS = [
  { tier: 1, key: "squad", minLevel: 25, limit: 5 },
  { tier: 2, key: "clan", minLevel: 50, limit: 10 },
  { tier: 3, key: "guild", minLevel: 100, limit: 25 },
] as const;
export type GuildTierKey = (typeof GUILD_TIERS)[number]["key"];
/** Mindest-Level zum Gründen (kleinste Stufe) */
export const GUILD_MIN_LEVEL = GUILD_TIERS[0].minLevel;

export function tierFor(tier: number) {
  return GUILD_TIERS.find((t) => t.tier === tier) ?? GUILD_TIERS[GUILD_TIERS.length - 1];
}
/** Stufe aus einem Level (für Anzeigen; die Datenbank prüft selbst) */
export function tierForLevel(level: number): number {
  let out = 0;
  for (const t of GUILD_TIERS) if (level >= t.minLevel) out = t.tier;
  return out;
}

/** Stufe und Platz mehrerer Gruppen. Fehlt Migration G8: alte Regel (Gilde, 30 Plätze). */
export async function getGuildTiers(ids: string[]): Promise<Map<string, { tier: number; limit: number }>> {
  const out = new Map<string, { tier: number; limit: number }>();
  if (!ids.length) return out;
  const { data, error } = await createPublicClient().rpc("guild_tiers", { p_ids: ids });
  for (const id of ids) out.set(id, { tier: 3, limit: 30 });
  if (!error) for (const r of data ?? []) out.set(r.guild_id, { tier: r.tier, limit: r.member_limit });
  return out;
}

export type GuildTagInfo = { tag: string; name: string; emblem: string; color: GuildColor; image: string | null; role: string };

/** Gilden-Kürzel für mehrere Nutzer (für Ranglisten, Kommentare, Profile). Fehlt Migration 16 → leer. */
export async function guildTagsFor(userIds: string[]): Promise<Map<string, GuildTagInfo>> {
  const out = new Map<string, GuildTagInfo>();
  if (userIds.length === 0) return out;
  const supabase = createPublicClient();
  const { data: members, error } = await supabase.from("guild_members").select("user_id, guild_id, role").in("user_id", userIds);
  if (error || !members?.length) return out;
  const { data: guilds } = await supabase.from("guilds").select("*").in("id", [...new Set(members.map((m) => m.guild_id))]);
  const byId = new Map((guilds ?? []).map((g) => [g.id, g]));
  for (const m of members) {
    const g = byId.get(m.guild_id);
    if (g) out.set(m.user_id, { tag: g.tag, name: g.name, emblem: g.emblem, color: g.color, image: g.image_url ?? null, role: m.role });
  }
  return out;
}

export async function getGuildByTag(tag: string): Promise<GuildRow | null> {
  if (!/^[A-Za-z0-9]{2,5}$/.test(tag)) return null;
  const { data } = await createPublicClient().from("guilds").select("*").eq("tag", tag.toUpperCase()).maybeSingle();
  return data;
}

/** Gilden-Turnier von Yunoria Games: Rangliste nach Spiele-XP der Mitglieder. */
export async function getGuildBoard(period: string, limit = 50) {
  const { data, error } = await createPublicClient().rpc("game_guild_leaderboard", { p_period: period, p_limit: limit });
  return error ? null : (data ?? []).map((g) => ({ ...g, emblem: "", color: g.color as GuildColor }));
}

/** Mitgliederliste mit Spiele-XP (Level und Rang kommen aus den Spielen, nicht vom Lesen). */
export async function getGuildRoster(guildId: string, period = "all") {
  const client = createPublicClient();
  const { data } = await client.rpc("guild_roster", { p_guild: guildId, p_period: period });
  const roster = data ?? [];
  if (!roster.length) return [];
  const { data: games } = await client.from("game_profiles").select("user_id, xp, rank_system").in("user_id", roster.map((m) => m.user_id));
  const byId = new Map((games ?? []).map((g) => [g.user_id, g]));
  return roster
    .map((m) => {
      const g = byId.get(m.user_id);
      return { ...m, game_xp: g?.xp ?? 0, game_rank_system: g && isGameRankSystem(g.rank_system) ? g.rank_system : ("league" as const) };
    })
    .sort((a, b) => b.game_xp - a.game_xp);
}
