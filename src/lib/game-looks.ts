import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

export type GameLook = { avatar: unknown; nameColor: string | null };

/** Gebaute Avatare und Namensfarben mehrerer Personen (leer, solange die Migrationen fehlen) */
export async function gameLooks(ids: string[]): Promise<Map<string, GameLook>> {
  const uniq = [...new Set(ids)].filter(Boolean).slice(0, 200);
  if (uniq.length === 0) return new Map();
  const { data, error } = await createPublicClient().from("game_profiles").select("*").in("user_id", uniq);
  if (error || !data) return new Map();
  return new Map(
    (data as { user_id: string; avatar?: unknown; name_color?: string | null }[]).map((r) => [r.user_id, { avatar: r.avatar ?? null, nameColor: r.name_color ?? null }]),
  );
}
