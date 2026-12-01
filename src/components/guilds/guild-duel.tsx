import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { withLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";
import { GuildDuelClaim } from "./guild-duel-claim";

type Duel = {
  opponent: { id: string; name: string; tag: string; color: string } | null;
  mine: number;
  theirs: number | null;
  hours_left: number;
  last_won: boolean | null;
  claimed: boolean;
};

/** Wöchentliches Gilden-Duell: Gegner, Stand (XP pro Mitglied), Siegbelohnung der Vorwoche */
export async function GuildDuel({ guildId, guildTag, isMember, locale, dict }: { guildId: string; guildTag: string; isMember: boolean; locale: Locale; dict: Dictionary }) {
  const t = dict.guilds.duel;
  const q = dict.engage.quests;
  const { data, error } = await (await createClient()).rpc("guild_duel", { p_guild: guildId });
  if (error || !data) return null; // Migration G17 fehlt → Karte weglassen
  const d = data as Duel;
  const time = d.hours_left >= 48 ? q.days.replace("{n}", String(Math.floor(d.hours_left / 24))) : q.hours.replace("{n}", String(d.hours_left));
  const theirs = d.theirs ?? 0;
  const total = d.mine + theirs;
  const pct = total > 0 ? (d.mine / total) * 100 : 50;
  const mood = d.mine > theirs ? t.ahead : d.mine < theirs ? t.behind : t.tied;
  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-black">
          <Icon name="ninja" size={24} /> {t.title}
        </h2>
        <p className="text-xs font-semibold text-subtle">{t.ends.replace("{time}", time)}</p>
      </div>
      {d.opponent ? (
        <>
          <div className="mt-3 flex items-center justify-between gap-3 text-sm font-black">
            <span className="truncate">[{guildTag}]</span>
            <span className="text-xs font-semibold text-subtle">{t.vs}</span>
            <Link href={withLocale(locale, `/guilds/${d.opponent.tag}`)} className="truncate hover:underline">
              [{d.opponent.tag}] {d.opponent.name}
            </Link>
          </div>
          <div className="mt-2 flex h-5 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full bg-gradient-to-r from-accent to-pink-500 transition-[width] duration-700" style={{ width: `${pct}%` }} />
            <div className="h-full flex-1 bg-gradient-to-r from-sky-400 to-sky-600" />
          </div>
          <div className="mt-1 flex justify-between text-xs font-bold tabular-nums">
            <span>{d.mine} {t.perMember}</span>
            <span>{theirs} {t.perMember}</span>
          </div>
          <p className={cn("mt-2 text-sm font-black", d.mine > theirs ? "text-success" : "text-muted")}>{mood}</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">{t.none}</p>
      )}
      {d.last_won !== null && (
        <div className="mt-3 border-t border-border pt-3">
          <p className={cn("text-sm font-bold", d.last_won ? "text-success" : "text-muted")}>{d.last_won ? `🏆 ${t.lastWon}` : t.lastLost}</p>
          {d.last_won && isMember && (
            <div className="mt-2">
              <GuildDuelClaim claimed={d.claimed} labels={{ claim: t.claim.replace("{xp}", "30"), claimed: t.claimed, needXp: t.needXp }} />
            </div>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-subtle">{t.info}</p>
    </section>
  );
}
