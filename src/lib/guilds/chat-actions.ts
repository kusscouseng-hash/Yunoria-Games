"use server";

import { createClient } from "@/lib/supabase/server";

export type ChatMessage = { id: number; user_id: string; username: string; avatar_url: string | null; body: string; created_at: string };
const ERRORS = ["link", "contact", "bad_word", "too_fast", "too_long", "empty"] as const;
export type ChatError = (typeof ERRORS)[number] | "generic";

/** Nachricht senden – die Datenbank prüft Links, Kontaktdaten, Schimpfwörter und Tempo. */
export async function sendGuildMessage(body: string): Promise<{ ok: true } | { ok: false; error: ChatError }> {
  const text = String(body ?? "").slice(0, 400);
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_guild_message", { p_body: text });
  if (!error) return { ok: true };
  const code = ERRORS.find((e) => error.message.includes(e));
  return { ok: false, error: code ?? "generic" };
}

/** Nachrichten der eigenen Gruppe (neuere als afterId), älteste zuerst. null = Fehler. */
export async function fetchGuildChat(afterId = 0): Promise<ChatMessage[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("guild_chat", { p_after: Math.max(0, Math.floor(afterId) || 0), p_limit: 60 });
  return error ? null : [...(data ?? [])].reverse();
}

export async function deleteGuildMessage(id: number): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_guild_message", { p_id: Math.floor(id) });
  return !error;
}

export async function reportGuildMessage(id: number): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_guild_message", { p_id: Math.floor(id) });
  return !error;
}
