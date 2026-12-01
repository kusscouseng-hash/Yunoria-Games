"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function claimReferralRewards(): Promise<{ count: number; xp: number } | null> {
  const { data, error } = await (await createClient()).rpc("claim_referral_rewards");
  if (error) return null;
  revalidatePath("/[lang]/account", "page");
  const d = data as { count: number; xp: number };
  return { count: d.count, xp: d.xp };
}
