"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PICKS_TAG, providerCatalog, AUTO_HIDDEN_TAG } from "./sources";
import { isArcadeSource } from "./types";

/**
 * Spiel in die handverlesene Auswahl aufnehmen oder entfernen (nur Admins).
 * Die Spieldaten kommen nicht aus dem Formular, sondern frisch aus dem Katalog des Anbieters.
 * Zusätzlich prüft die Datenbank per RLS (is_admin()).
 */
export async function togglePick(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;

  const source = String(fd.get("source") ?? "");
  const id = String(fd.get("id") ?? "");
  const mode = String(fd.get("mode") ?? "");
  // Community-Spiele werden über die Freigabe gesteuert, nicht über Auswahl/Verstecken
  if (!isArcadeSource(source) || source === "cm" || !/^[a-z0-9-]{1,120}$/.test(id)) return;

  const supabase = await createClient();
  if (mode === "remove") {
    await supabase.from("arcade_picks").delete().eq("game_id", id);
  } else if (mode === "add") {
    const game = (await providerCatalog(source)).find((g) => g.id === id);
    if (!game || game.source === "cm") return;
    // Schon ausgewählt → Datenbank meldet doppelten Schlüssel, das ist egal
    await supabase.from("arcade_picks").insert({
      source: game.source,
      game_id: game.id,
      title: game.title,
      description: game.description,
      category: game.category,
      width: Math.min(Math.max(game.width, 50), 4000),
      height: Math.min(Math.max(game.height, 50), 4000),
      banner: game.banner,
      icon: game.icon,
    });
  } else {
    return;
  }
  updateTag(PICKS_TAG);
}

/**
 * Spiel für alle verstecken oder wieder zeigen (nur Admins). Versteckte Spiele fliegen
 * auch aus der Auswahl und erscheinen nirgends mehr auf der Seite.
 */
export async function toggleHidden(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;

  const source = String(fd.get("source") ?? "");
  const id = String(fd.get("id") ?? "");
  const mode = String(fd.get("mode") ?? "");
  // Community-Spiele werden über die Freigabe gesteuert, nicht über Auswahl/Verstecken
  if (!isArcadeSource(source) || source === "cm" || !/^[a-z0-9-]{1,120}$/.test(id)) return;

  const supabase = await createClient();
  if (mode === "show") {
    await supabase.from("arcade_hidden").delete().eq("game_id", id);
  } else if (mode === "hide") {
    const game = (await providerCatalog(source)).find((g) => g.id === id);
    if (!game || game.source === "cm") return;
    // Schon versteckt → doppelter Schlüssel, das ist egal
    await supabase.from("arcade_hidden").insert({ game_id: game.id, source: game.source, title: game.title, banner: game.banner });
    await supabase.from("arcade_picks").delete().eq("game_id", id);
    // Offene Meldungen zu diesem Spiel sind damit erledigt (fehlt Migration G7 → egal)
    await supabase.rpc("resolve_game_reports", { p_key: id.toLowerCase() });
    // Ein automatisch verstecktes Spiel ist jetzt dauerhaft versteckt → Auto-Eintrag weg (fehlt G21 → egal)
    await supabase.rpc("admin_auto_hidden_decide", { p_key: id.toLowerCase(), p_keep: false });
    updateTag(AUTO_HIDDEN_TAG);
  } else {
    return;
  }
  updateTag(PICKS_TAG);
}

/** Alle offenen Meldungen eines Spiels als erledigt markieren (nur Admins). */
export async function resolveReports(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;
  const key = String(fd.get("key") ?? "");
  if (!/^[a-z0-9:-]{1,80}$/.test(key)) return;
  const supabase = await createClient();
  // „Erledigt“ = Spiel bleibt sichtbar; war es automatisch versteckt, wird es freigegeben und geschützt
  const { error } = await supabase.rpc("admin_auto_hidden_decide", { p_key: key, p_keep: true });
  if (error) await supabase.rpc("resolve_game_reports", { p_key: key });
  updateTag(AUTO_HIDDEN_TAG);
  revalidatePath("/[lang]/admin/arcade", "page");
}

/** Admin: Meldungen einer Chat-Nachricht verwerfen (Nachricht bleibt). */
export async function dismissChatReports(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await (await createClient()).rpc("dismiss_chat_reports", { p_id: id });
  revalidatePath("/[lang]/admin/arcade", "page");
}

/** Admin: Chat-Nachricht löschen. */
export async function adminDeleteChatMessage(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await (await createClient()).rpc("delete_guild_message", { p_id: id });
  revalidatePath("/[lang]/admin/arcade", "page");
}
