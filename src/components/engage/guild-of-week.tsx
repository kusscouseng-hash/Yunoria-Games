import Link from "next/link";
import { GuildEmblem } from "@/components/guilds/guild-tag";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { createPublicClient } from "@/lib/supabase/public";
import type { GuildColor } from "@/lib/supabase/database.types";
import { Icon } from "@/components/ui/icon";

/** „Gilde der Woche“: Gewinner der letzten abgeschlossenen Woche (nichts, solange es keinen gibt). */
export async function GuildOfWeek({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const { data, error } = await createPublicClient().rpc("game_guild_of_week");
  const w = !error && data?.[0];
  if (!w) return null;
  const g = dict.engage;
  return (
    <Link
      href={withLocale(locale, `/guilds/${w.tag}`)}
      className="flex items-center gap-3 rounded-2xl border border-yellow-400/40 bg-gradient-to-r from-yellow-400/15 to-transparent p-3 transition-colors hover:border-yellow-400/70"
    >
      <Icon name="crown" size={30} />
      <GuildEmblem image={w.image_url} tag={w.tag} color={w.color as GuildColor} size={38} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wider text-yellow-600 dark:text-yellow-300">{g.guildOfWeek}</p>
        <p className="truncate font-black">{w.name}</p>
        <p className="text-xs text-muted">{g.guildOfWeekText.replace("{xp}", String(w.xp))}</p>
      </div>
    </Link>
  );
}
