"use server";

import { createClient } from "@/lib/supabase/server";

export type ArcadeClaim =
  | { ok: true; xp: number; todayArcade: number; cap: number; capped: boolean; totalXp?: number }
  | { ok: false; error: "signin" | "too_fast" | "generic" };

/** Eine Minute Spielzeit melden – die Datenbank prüft Tempo und Tageslimit; mit Spielname auch für die Statistik. */
export async function claimArcadeMinute(gameKey?: string): Promise<ArcadeClaim> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: "signin" };
  const key = gameKey && /^[a-z0-9:-]{1,80}$/.test(gameKey) ? gameKey : null;
  let { data, error } = key ? await supabase.rpc("claim_arcade_minute", { p_key: key }) : await supabase.rpc("claim_arcade_minute");
  // Falls Migration G5 noch fehlt: ohne Spielname
  if (key && error && /function|schema cache/i.test(error.message)) ({ data, error } = await supabase.rpc("claim_arcade_minute"));
  if (error || !data) return { ok: false, error: error?.message?.includes("too_fast") ? "too_fast" : "generic" };
  const d = data as { xp: number; today_arcade: number; cap: number; capped: boolean; total_xp?: number };
  return { ok: true, xp: d.xp, todayArcade: d.today_arcade, cap: d.cap, capped: d.capped, totalXp: d.total_xp };
}

/** Spiel unter „Zuletzt gespielt“ merken (nur angemeldet; Fehler werden ignoriert). */
export async function recordRecentGame(key: string): Promise<void> {
  if (!/^[a-z0-9:-]{1,80}$/.test(key)) return;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return;
  await supabase.rpc("touch_recent_game", { p_key: key });
}

// ------------------------------------------------------------ Favoriten & Bewertungen

const KEY_RE = /^[a-z0-9:-]{1,80}$/;

/** Favorit an/aus. Gibt den neuen Zustand zurück (null = nicht angemeldet/Fehler). */
export async function toggleFavorite(key: string): Promise<boolean | null> {
  if (!KEY_RE.test(key)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("toggle_favorite", { p_key: key });
  return error ? null : Boolean(data);
}

export type RatingSummary = { up: number; down: number; mine: number };

/** Daumen hoch (1), runter (-1), zurücknehmen (0). Gibt die neuen Zahlen zurück. */
export async function rateGame(key: string, value: -1 | 0 | 1): Promise<RatingSummary | null> {
  if (!KEY_RE.test(key)) return null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("rate_game", { p_key: key, p_value: value });
  if (error) return null;
  const { data } = await supabase.rpc("game_rating", { p_key: key });
  return (data as RatingSummary) ?? null;
}

// ------------------------------------------------------------ Tägliche Belohnung

export type DailyResult = { claimed: boolean; streak: number; best: number; xp: number; freezes?: number; freeze_used?: number } | null;

export async function claimDailyBonus(): Promise<DailyResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_daily_bonus");
  return error ? null : (data as DailyResult);
}

export type QuestResult = { claimed: boolean; xp: number } | null;

/** Belohnung einer geschafften Wochen-Aufgabe abholen. */
export async function claimWeeklyQuest(quest: string): Promise<QuestResult> {
  if (!/^[a-z]{1,20}$/.test(quest)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_weekly_quest", { p_quest: quest });
  return error ? null : (data as QuestResult);
}

const REASONS = ["not_loading", "broken", "inappropriate", "other"] as const;
export type ReportReason = (typeof REASONS)[number];

/** Spiel melden (nur angemeldet). */
export async function reportGame(key: string, reason: string, note: string): Promise<"ok" | "signin" | "error"> {
  if (!KEY_RE.test(key) || !REASONS.includes(reason as ReportReason)) return "error";
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return "signin";
  const { error } = await supabase.rpc("report_game", { p_key: key, p_reason: reason, p_note: note.slice(0, 300) });
  return error ? "error" : "ok";
}

/** Profilrahmen und Titel speichern (die Datenbank prüft, ob beides freigeschaltet ist). */
export async function setGameCosmetics(frame: string, title: string): Promise<boolean> {
  if (!/^[a-z]{1,20}$/.test(frame) || (title !== "" && !/^[a-z]{1,20}$/.test(title))) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_game_cosmetics", { p_frame: frame, p_title: title });
  return !error;
}

/** Stufe des laufenden Saison-Events abholen. */
export async function claimEventStep(step: number): Promise<{ claimed: boolean; xp: number } | null> {
  if (![1, 2, 3].includes(step)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_event_step", { p_step: step });
  return error ? null : (data as { claimed: boolean; xp: number });
}

/** Belohnung des Gilden-Wochenziels abholen. */
export async function claimGuildGoal(): Promise<"ok" | "too_little" | "error"> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_guild_goal");
  if (error) return error.message.includes("too_little") ? "too_little" : "error";
  return (data as { claimed: boolean } | null)?.claimed === false ? "error" : "ok";
}

/** Siegbelohnung des Gilden-Duells der letzten Woche abholen */
export async function claimGuildDuel(): Promise<"ok" | "too_little" | "error"> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_guild_duel");
  if (error) return error.message.includes("too_little") ? "too_little" : "error";
  return (data as { claimed: boolean } | null)?.claimed === false ? "error" : "ok";
}
