import "server-only";
import { cookies } from "next/headers";
import type { createClient } from "@/lib/supabase/server";

/** Nach erfolgreicher Anmeldung: Einladungs-Cookie einlösen (scheitert nie, löscht das Cookie). */
export async function applyReferral(supabase: Awaited<ReturnType<typeof createClient>>): Promise<void> {
  try {
    const jar = await cookies();
    const ref = jar.get("yg_ref")?.value;
    if (!ref) return;
    const { data, error } = await supabase.rpc("record_referral", { p_inviter: ref });
    // Bei fehlender Migration (error) Cookie behalten, sonst einmalig verbrauchen
    if (!error || data) jar.delete("yg_ref");
  } catch {
    /* Einladung ist nie wichtiger als die Anmeldung */
  }
}
