"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const KNOWN = ["already", "not_found", "self", "too_many_friends", "too_many_requests"] as const;
export type FriendResult = "sent" | "accepted" | (typeof KNOWN)[number] | "generic";

/** Freundschaftsanfrage per Benutzername */
export async function sendFriendRequest(username: string): Promise<FriendResult> {
  const name = String(username ?? "").trim().slice(0, 40);
  if (!name) return "not_found";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_friend_request", { p_username: name });
  revalidatePath("/[lang]/friends", "page");
  if (error) return KNOWN.find((k) => error.message.includes(k)) ?? "generic";
  return data === "accepted" ? "accepted" : data === "already" ? "already" : "sent";
}

export async function respondFriendRequest(fd: FormData): Promise<void> {
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await (await createClient()).rpc("respond_friend_request", { p_id: id, p_accept: fd.get("accept") === "1" });
  revalidatePath("/[lang]/friends", "page");
}

export async function removeFriend(fd: FormData): Promise<void> {
  const id = String(fd.get("user") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await (await createClient()).rpc("remove_friend", { p_user: id });
  revalidatePath("/[lang]/friends", "page");
}

/** Für den Knopf auf dem Profil: Anfrage senden oder annehmen */
export async function profileFriendAction(username: string): Promise<FriendResult> {
  return sendFriendRequest(username);
}
