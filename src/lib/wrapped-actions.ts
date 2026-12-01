"use server";

import { createClient } from "@/lib/supabase/server";

/** Eigenen Jahresrückblick für das Teilen-Bild freigeben */
export async function shareYearReview(year: number): Promise<void> {
  if (!Number.isInteger(year) || year < 2026 || year > 2100) return;
  await (await createClient()).rpc("share_year_review", { p_year: year });
}
