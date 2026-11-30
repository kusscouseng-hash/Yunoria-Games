"use server";

import { revalidatePath, updateTag } from "next/cache";
import { COMMUNITY_HOSTS, COMMUNITY_TAG } from "@/lib/arcade/community";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const CATS = ["action", "puzzle", "racing", "sports", "brain", "casual", "creative", "animals", "strategy"];
export type SubmitValues = { title: string; description: string; category: string; embed: string; cover: string; proof: string; portrait: boolean };
export type SubmitState = { ok?: boolean; error?: "rights_required" | "too_many_pending" | "too_many" | "invalid_link" | "invalid_cover" | "title" | "generic"; values?: SubmitValues };

/** Spiel einreichen – die Datenbank prüft noch einmal alles (Plattform, Rechte, Grenzen). */
export async function submitCommunityGame(_prev: SubmitState, fd: FormData): Promise<SubmitState> {
  const title = String(fd.get("title") ?? "").trim();
  const description = String(fd.get("description") ?? "").trim().slice(0, 600);
  const category = String(fd.get("category") ?? "");
  const embed = String(fd.get("embed") ?? "").trim();
  const cover = String(fd.get("cover") ?? "").trim();
  const proof = String(fd.get("proof") ?? "").trim();
  // Eingaben zurückgeben, damit bei einem Fehler nichts verloren geht
  const values: SubmitValues = { title, description, category, embed, cover, proof, portrait: fd.get("portrait") === "on" };
  if (fd.get("rights") !== "on") return { error: "rights_required", values };
  if (title.length < 3 || title.length > 60) return { error: "title", values };
  if (!COMMUNITY_HOSTS.test(embed)) return { error: "invalid_link", values };
  if (!/^https:\/\/\S+$/.test(cover) || cover.length > 500) return { error: "invalid_cover", values };
  if (proof && !/^https:\/\/\S+$/.test(proof)) return { error: "invalid_cover", values };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_community_game", {
    p_title: title,
    p_description: description,
    p_category: CATS.includes(category) ? category : "casual",
    p_embed_url: embed,
    p_cover_url: cover,
    p_portrait: fd.get("portrait") === "on",
    p_proof_url: proof || null,
    p_rights: true,
  });
  if (error) {
    const known = (["rights_required", "too_many_pending", "too_many"] as const).find((e) => error.message.includes(e));
    return { error: known ?? (error.message.includes("embed_url") ? "invalid_link" : "generic"), values };
  }
  revalidatePath("/[lang]/submit", "page");
  return { ok: true };
}

export async function withdrawCommunityGame(fd: FormData): Promise<void> {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await (await createClient()).rpc("withdraw_community_game", { p_id: id });
  revalidatePath("/[lang]/submit", "page");
}

/** Admin: freigeben / ablehnen / offline nehmen */
export async function reviewCommunityGame(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id) || !["approved", "rejected", "pending"].includes(status)) return;
  await (await createClient()).rpc("review_community_game", { p_id: id, p_status: status, p_note: String(fd.get("note") ?? "").slice(0, 300) });
  updateTag(COMMUNITY_TAG);
  revalidatePath("/[lang]/admin/arcade", "page");
}
