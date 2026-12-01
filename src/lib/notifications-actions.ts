"use server";

import { createClient } from "@/lib/supabase/server";

export async function markNotificationsSeen(): Promise<void> {
  await (await createClient()).rpc("mark_notifications_seen");
}
