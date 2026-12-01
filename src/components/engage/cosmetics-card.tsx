import { Avatar } from "@/components/community/avatar";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { CurrentUser } from "@/lib/auth/session";
import type { BadgeStats } from "@/lib/badges";
import { FRAMES, TITLES, meets } from "@/lib/cosmetics";
import { levelFromXp } from "@/lib/levels";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { CosmeticsPicker } from "./cosmetics-picker";

/** Karte „Rahmen & Titel“ auf der Konto-Seite. */
export async function CosmeticsCard({ user, dict }: { user: CurrentUser; dict: Dictionary }) {
  const c = dict.engage.cosmetics;
  const { data } = await createPublicClient().rpc("badge_stats", { p_user: user.id });
  const stats = (data as BadgeStats | null) ?? null;
  const level = levelFromXp(user.gameXp).level;
  const all = user.role === "admin" || user.isOwner;
  // Events, deren letzte Stufe schon geschafft ist (fehlt Migration G10 → keine)
  const { data: done } = await (await createClient()).from("game_event_claims").select("event").eq("user_id", user.id).eq("step", 3);
  const events = (done ?? []).map((d) => d.event);
  const unlockedFrames = FRAMES.filter((f) => all || meets(f.req, level, stats, events)).map((f) => f.id);
  const unlockedTitles = TITLES.filter((t) => all || meets(t.req, level, stats, events)).map((t) => t.id);
  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
        <Icon name="crown" size={24} /> {c.heading}
      </h2>
      <CosmeticsPicker
        avatar={<Avatar url={user.avatarUrl} game={user.gameAvatar} name={user.username} size={44} className="border-0" />}
        frame={user.gameFrame ?? "none"}
        title={user.gameTitle ?? ""}
        unlockedFrames={unlockedFrames}
        unlockedTitles={unlockedTitles}
        labels={{ ...c, eventNames: dict.engage.events.names }}
      />
    </section>
  );
}
