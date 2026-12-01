"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseAvatar, type AvatarCfg } from "@/lib/shop";

const ERRORS = ["not_enough", "level_too_low", "owned", "not_for_sale", "freeze_full", "locked"] as const;
export type ShopError = (typeof ERRORS)[number] | "generic";
const why = (msg: string): ShopError => ERRORS.find((e) => msg.includes(e)) ?? "generic";

export async function buyItem(id: string): Promise<{ ok: true; coins: number } | { ok: false; error: ShopError }> {
  if (!/^[a-z]{1,20}$/.test(id)) return { ok: false, error: "generic" };
  const { data, error } = await (await createClient()).rpc("buy_item", { p_id: id });
  if (error) return { ok: false, error: why(error.message) };
  revalidatePath("/[lang]/shop", "page");
  return { ok: true, coins: (data as { coins: number }).coins };
}

export async function saveAvatar(cfg: AvatarCfg | null): Promise<{ ok: boolean; error?: ShopError }> {
  const clean = cfg === null ? null : parseAvatar(cfg);
  if (cfg !== null && !clean) return { ok: false, error: "generic" };
  const { error } = await (await createClient()).rpc("set_game_avatar", { p: clean });
  if (error) return { ok: false, error: why(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function equipBanner(id: string): Promise<{ ok: boolean; error?: ShopError }> {
  if (!/^[a-z]{1,20}$/.test(id)) return { ok: false, error: "generic" };
  const { error } = await (await createClient()).rpc("set_game_banner", { p_id: id });
  if (error) return { ok: false, error: why(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function equipNameColor(id: string): Promise<{ ok: boolean; error?: ShopError }> {
  if (!/^[a-z]{1,20}$/.test(id)) return { ok: false, error: "generic" };
  const { error } = await (await createClient()).rpc("set_game_name_color", { p_id: id });
  if (error) return { ok: false, error: why(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function claimPass(): Promise<{ coins: number; items: string[] } | null> {
  const { data, error } = await (await createClient()).rpc("claim_pass");
  if (error) return null;
  revalidatePath("/[lang]/pass", "page");
  return data as { coins: number; items: string[] };
}
