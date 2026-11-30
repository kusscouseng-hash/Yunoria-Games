import type { Dictionary } from "@/i18n/dictionaries/en";
import { intlLocale, type Locale } from "@/i18n/config";
import { fetchGuildChat } from "@/lib/guilds/chat-actions";
import { GuildChat } from "./guild-chat";

/** Chat nur für Mitglieder (Daten laden, dann die Chat-Ansicht). Fehlt Migration G12 → nichts. */
export async function GuildChatSection({ myId, canModerate, locale, dict }: { myId: string; canModerate: boolean; locale: Locale; dict: Dictionary }) {
  const initial = await fetchGuildChat(0);
  if (!initial) return null;
  return <GuildChat initial={initial} myId={myId} canModerate={canModerate} locale={intlLocale(locale)} labels={dict.guilds.chat} />;
}
