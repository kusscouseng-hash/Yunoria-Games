import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { withLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { gameLooks } from "@/lib/game-looks";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/community/avatar";
import { PlayerName } from "@/components/shop/player-name";

/** Top 10 der letzten Woche (wertet die Vorwoche beim ersten Aufruf aus) */
export async function WeekChampions({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.champions;
  const { data, error } = await (await createClient()).rpc("last_week_champions");
  if (error || !data || data.length === 0) return null; // Migration G20 fehlt oder noch keine Woche gewertet
  const avatars = await gameLooks(data.map((r) => r.user_id));
  return (
    <section className="mt-6 rounded-2xl border-2 border-amber-400/50 bg-amber-400/10 p-4">
      <h2 className="text-center text-lg font-black">🏆 {t.lastWeek}</h2>
      <ol className="mt-3 flex gap-3 overflow-x-auto pb-1">
        {data.map((r) => (
          <li key={r.user_id} className="shrink-0">
            <Link href={withLocale(locale, `/u/${encodeURIComponent(r.username)}`)} className="flex w-20 flex-col items-center gap-1 text-center hover:opacity-90">
              <span className={cn("relative rounded-full", r.place === 1 && "ring-4 ring-amber-400")}>
                <Avatar url={r.avatar_url} game={avatars.get(r.user_id)?.avatar} name={r.username} size={48} />
                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[10px] font-black text-background">{r.place}</span>
              </span>
              <PlayerName name={r.username} color={avatars.get(r.user_id)?.nameColor} className="w-full truncate text-xs font-bold" />
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-center text-xs text-muted">{t.info}</p>
    </section>
  );
}
