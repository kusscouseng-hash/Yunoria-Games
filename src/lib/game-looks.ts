import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

/** Gebaute Avatare mehrerer Personen (leer, solange Migration G19 fehlt) */
export async function gameAvatars(ids: string[]): Promise<Map<string, unknown>> {
  const uniq = [...new Set(ids)].filter(Boolean).slice(0, 200);
  if (uniq.length === 0) return new Map();
  const { data, error } = await createPublicClient().from("game_profiles").select("user_id, avatar").in("user_id", uniq);
  if (error || !data) return new Map();
  return new Map((data as { user_id: string; avatar: unknown }[]).filter((r) => r.avatar).map((r) => [r.user_id, r.avatar]));
}
