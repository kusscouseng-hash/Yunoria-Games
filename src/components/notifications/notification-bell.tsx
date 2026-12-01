import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { BellMenu, type Notice } from "./bell-menu";

type Raw = { kind: string; name?: string; tag?: string; n?: number; place?: number; todo: boolean; new?: boolean };

/** Glocke oben rechts (nur angemeldet). Fehlt Migration G23 → keine Glocke. */
export async function NotificationBell({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const { data, error } = await (await createClient()).rpc("my_notifications");
  if (error || !data) return null;
  const t = dict.notifications;
  const d = data as { unread: number; items: Raw[] };
  const L = (p: string) => withLocale(locale, p);
  const map = (r: Raw): Notice | null => {
    const n = String(r.n ?? 0);
    const base = { kind: r.kind, todo: r.todo, fresh: Boolean(r.new) };
    switch (r.kind) {
      case "friend_request":
        return { ...base, emoji: "👋", text: t.friendRequest.replace("{name}", r.name ?? ""), href: L("/friends") };
      case "friend_accepted":
        return { ...base, emoji: "🤝", text: t.friendAccepted.replace("{name}", r.name ?? ""), href: L(`/u/${encodeURIComponent(r.name ?? "")}`) };
      case "duel_won":
        return { ...base, emoji: "⚔️", text: t.duelWon, href: L(`/guilds/${r.tag ?? ""}`) };
      case "pass":
        return { ...base, emoji: "⭐", text: t.pass.replace("{n}", n), href: L("/pass") };
      case "referral":
        return { ...base, emoji: "🎁", text: t.referral.replace("{n}", n), href: L("/account") };
      case "quests":
        return { ...base, emoji: "✅", text: t.quests.replace("{n}", n), href: L("/account") };
      case "champion":
        return { ...base, emoji: "🏆", text: t.champion.replace("{place}", String(r.place ?? "")), href: L("/leaderboard") };
      case "daily":
        return { ...base, emoji: "🔥", text: t.daily, href: L("/") };
      case "admin_reports":
        return { ...base, emoji: "🚩", text: t.adminReports.replace("{n}", n), href: L("/admin/arcade") };
      case "admin_community":
        return { ...base, emoji: "📥", text: t.adminCommunity.replace("{n}", n), href: L("/admin/arcade") };
      default:
        return null;
    }
  };
  const items = (d.items ?? []).map(map).filter((x): x is Notice => x !== null);
  return <BellMenu unread={d.unread ?? 0} items={items} labels={{ title: t.title, empty: t.empty, open: t.open }} />;
}
