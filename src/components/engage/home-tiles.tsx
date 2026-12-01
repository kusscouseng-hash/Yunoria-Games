import Link from "next/link";
import type { ReactNode } from "react";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getCurrentUser } from "@/lib/auth/session";
import { EVENTS, isEventId } from "@/lib/events";
import { allTiles } from "@/lib/catalog";
import { getGameOfDay } from "@/lib/game-of-day";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { EventMini } from "./event-mini";
import type { EventStep } from "./event-steps";

/**
 * Kleine Kacheln oben auf der Startseite (Weiterspielen, Spiel des Tages, Event, Jahresrückblick).
 * Handy: nebeneinander zum Wischen. Ab Tablet: alle in einer Reihe. So sieht man sofort die Spiele.
 */
export function HomeTiles({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 sm:scroll-px-6 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 md:mx-0 md:grid md:auto-cols-fr md:grid-flow-col md:overflow-visible md:px-0 md:pb-0">
      {children}
    </div>
  );
}

const tile = "group relative flex h-[88px] w-[82%] shrink-0 snap-start items-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface p-2 pr-3 shadow-sm transition-transform hover:-translate-y-0.5 sm:w-[60%] md:w-auto";
const PlayDot = () => (
  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow transition-transform group-hover:scale-110" aria-hidden="true">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
  </span>
);

/** Spiel des Tages (doppelte XP) */
export async function GameOfDayTile({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const g = dict.engage.gameOfDay;
  const got = await getGameOfDay(locale);
  if (!got || got.tile.kind !== "arcade") return null;
  const { tile: t, bonus } = got;
  return (
    <Link href={t.href} className={tile} data-testid="tile-gotd">
      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschaubild des Anbieters */}
      <img src={t.cover} alt="" className="h-full w-[72px] shrink-0 rounded-xl object-cover" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wide text-accent-hover">
          <Icon name="star" size={14} /> {g.title}
        </p>
        <p className="truncate font-black">{t.title}</p>
        {bonus && <span className="mt-0.5 inline-block rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-px text-[10px] font-black text-white">⚡ {g.badge}</span>}
      </div>
      <PlayDot />
    </Link>
  );
}

/** Zuletzt gespieltes Spiel */
export async function ContinueTile({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { data } = await (await createClient()).from("game_recent").select("game_key").eq("user_id", user.id).order("played_at", { ascending: false }).limit(1);
  const key = data?.[0]?.game_key;
  if (!key) return null;
  const { arcade } = await allTiles(locale);
  const t = arcade.find((x) => x.kind === "arcade" && x.game.id.toLowerCase() === key);
  if (!t || t.kind !== "arcade") return null;
  const b = dict.browse;
  return (
    <Link href={t.href} className={tile} data-testid="tile-continue">
      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschaubild des Anbieters */}
      <img src={t.cover} alt="" className="h-full w-[72px] shrink-0 rounded-xl object-cover" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wide text-accent-hover">
          <Icon name="joystick" size={14} /> {b.continueTitle}
        </p>
        <p className="truncate font-black">{t.title}</p>
        <p className="truncate text-[11px] text-subtle">{b.categories[t.category]}</p>
      </div>
      <PlayDot />
    </Link>
  );
}

/** Laufendes Saison-Event, kompakt mit Fortschritt */
export async function EventTile({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const { data: cur, error } = await createPublicClient().rpc("current_event");
  const ev = cur?.[0];
  if (error || !ev || !isEventId(ev.event)) return null;
  const meta = EVENTS[ev.event];
  const e = dict.engage.events;
  const user = await getCurrentUser();
  let progress: { minutes: number; steps: EventStep[] } | null = null;
  if (user) {
    const { data } = await (await createClient()).rpc("event_progress");
    progress = (data as { minutes: number; steps: EventStep[] } | null) ?? null;
  }
  const inner = (
    <>
      <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-white/25">
        <Icon name={meta.icon} size={40} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5">
          <span className="truncate font-black">{e.names[ev.event]}</span>
          <span className="shrink-0 rounded-full bg-black/20 px-1.5 text-[10px] font-bold">{ev.days_left <= 1 ? e.lastDay : e.daysLeft.replace("{n}", String(ev.days_left))}</span>
        </p>
        {progress ? <EventMini minutes={progress.minutes} steps={progress.steps} labels={{ claim: e.claim, progress: e.progress }} /> : <p className="mt-0.5 truncate text-xs font-bold text-white/90">{e.signIn}</p>}
      </div>
    </>
  );
  const cls = `${tile} border-0 text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]`;
  const style = { background: `linear-gradient(120deg, ${meta.from}, ${meta.to})` };
  return progress ? (
    <div className={cls} style={style} data-testid="tile-event">
      {inner}
    </div>
  ) : (
    <Link href={withLocale(locale, "/login")} className={cls} style={style} data-testid="tile-event">
      {inner}
    </Link>
  );
}

/** Jahresrückblick (nur im Dezember, nur angemeldet) */
export async function WrappedTile({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  if (!(await getCurrentUser())) return null;
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", month: "numeric", year: "numeric" }).formatToParts(new Date());
  if (Number(parts.find((p) => p.type === "month")?.value) !== 12) return null;
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const t = dict.wrapped;
  return (
    <Link href={withLocale(locale, "/wrapped")} className={`${tile} border-0 bg-gradient-to-r from-violet-600 via-pink-500 to-amber-400 text-white`} data-testid="tile-wrapped">
      <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-white/20 text-4xl" aria-hidden="true">
        🎉
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-black leading-tight">{t.banner.replace("{year}", year)}</p>
        <p className="mt-0.5 text-[11px] font-bold text-white/90">{t.open} →</p>
      </div>
    </Link>
  );
}
