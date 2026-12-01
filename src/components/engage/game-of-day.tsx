import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getGameOfDay } from "@/lib/game-of-day";
import { Icon } from "@/components/ui/icon";

/** Große Karte „Spiel des Tages“ mit Hinweis auf doppelte XP. */
export async function GameOfDayCard({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const g = dict.engage.gameOfDay;
  const got = await getGameOfDay(locale);
  if (!got || got.tile.kind !== "arcade") return null;
  const { tile, bonus } = got;
  return (
    <Link
      href={tile.href}
      className="group relative flex overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition-transform hover:-translate-y-0.5"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschaubild des Anbieters */}
      <img src={tile.cover} alt="" className="h-32 w-44 shrink-0 object-cover sm:h-40 sm:w-64" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3 sm:p-5">
        <p className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-accent-hover">
            <Icon name="star" size={16} /> {g.title}
          </span>
          {bonus && (
            <span className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 text-[11px] font-black text-white shadow">⚡ {g.badge}</span>
          )}
        </p>
        <p className="truncate text-xl font-black sm:text-3xl">{tile.title}</p>
        {bonus && <p className="hidden text-sm text-muted sm:block">{g.note}</p>}
      </div>
      <span className="m-3 hidden h-12 shrink-0 items-center gap-2 self-center rounded-full bg-accent px-5 font-black text-white shadow-lg transition-transform group-hover:scale-105 sm:flex">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
        {g.play}
      </span>
    </Link>
  );
}

/** Kleiner Hinweis auf der Spielseite, wenn dieses Spiel heute das Spiel des Tages ist. */
export async function GameOfDayBadge({ locale, gameId, dict }: { locale: Locale; gameId: string; dict: Dictionary }) {
  const got = await getGameOfDay(locale);
  if (!got?.bonus || got.tile.kind !== "arcade" || got.tile.game.id !== gameId) return null;
  return (
    <p className="mb-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-center text-sm font-black text-white shadow">
      ⚡ {dict.engage.gameOfDay.title}: {dict.engage.gameOfDay.badge}
    </p>
  );
}
