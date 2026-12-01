import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { WrappedShare } from "@/components/wrapped/wrapped-share";
import { intlLocale, withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { allTiles } from "@/lib/catalog";
import { levelFromXp } from "@/lib/levels";
import { createClient } from "@/lib/supabase/server";

type Review = {
  year: number;
  minutes: number;
  xp: number;
  days: number;
  best_day: { day: string; minutes: number } | null;
  months: number[];
  daypart: "night" | "morning" | "afternoon" | "evening" | null;
  weekday: number | null;
  games: { key: string; minutes: number }[];
  games_count: number;
  streak_best: number;
  champion_weeks: number;
  friends: number;
  guild: { name: string; tag: string } | null;
  total_xp: number;
  better_than: number;
};

const thisYear = () => Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", year: "numeric" }).format(new Date()));

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: dict.wrapped.nav, robots: { index: false } };
}

export default async function WrappedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale, dict } = await getDictionary();
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}>
        <Body locale={locale} dict={dict} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Body({ locale, dict, searchParams }: { locale: Locale; dict: Dictionary; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = dict.wrapped;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="rounded-2xl border border-border bg-surface p-5 text-center">
        <Link href={`${withLocale(locale, "/login")}?next=${encodeURIComponent(withLocale(locale, "/wrapped"))}`} className="font-bold text-accent-hover hover:underline">
          {t.signIn}
        </Link>
      </p>
    );
  }
  const sp = await searchParams;
  const asked = Number(sp.year);
  const year = Number.isInteger(asked) && asked >= 2026 && asked <= thisYear() ? asked : thisYear();
  const { data, error } = await (await createClient()).rpc("year_review", { p_year: year });
  if (error || !data) return <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">{dict.shop.errors.generic}</p>;
  const r = data as Review;
  const nf = new Intl.NumberFormat(intlLocale(locale));
  const { arcade } = await allTiles(locale);
  const games = new Map(arcade.map((g) => [g.kind === "arcade" ? g.game.id.toLowerCase() : "", g]));
  const top = r.games.flatMap((g) => {
    const tile = games.get(g.key);
    return tile && tile.kind === "arcade" ? [{ ...g, href: tile.href, title: tile.title, cover: tile.cover }] : [];
  });
  const maxMonth = Math.max(1, ...r.months);
  const monthNames = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(intlLocale(locale), { month: "short" }).format(new Date(2026, i, 15)));
  const dayFmt = (d: string) => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long" }).format(new Date(`${d}T12:00:00`));

  return (
    <>
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-pink-500 to-amber-400 p-6 text-white shadow-xl sm:p-8">
        <p className="text-sm font-black uppercase tracking-wide text-white/80">{t.nav}</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-5xl">{t.title.replace("{year}", String(year))}</h1>
        <p className="mt-2 text-lg font-semibold text-white/90">{t.intro}</p>
        {r.minutes > 0 && (
          <div className="mt-6">
            <WrappedShare year={year} username={user.username} pagePath={withLocale(locale, `/u/${encodeURIComponent(user.username)}`)} labels={t} />
          </div>
        )}
      </section>

      {r.minutes === 0 && r.xp === 0 ? (
        <p className="mt-5 rounded-2xl border border-border bg-surface p-6 text-center text-muted">{t.empty}</p>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Stat value={nf.format(r.minutes)} label={`${t.minutes} · ${t.hoursEq.replace("{h}", nf.format(Math.round(r.minutes / 6) / 10))}`} tone="bg-gradient-to-br from-violet-500 to-indigo-600" />
            <Stat value={nf.format(r.days)} label={t.days} tone="bg-gradient-to-br from-pink-500 to-rose-600" />
            <Stat value={nf.format(r.xp)} label={t.xp} tone="bg-gradient-to-br from-amber-400 to-orange-500" />
            <Stat value={nf.format(r.games_count)} label={t.games} tone="bg-gradient-to-br from-emerald-500 to-teal-600" />
          </div>

          {r.better_than > 0 && (
            <p className="mt-5 rounded-3xl bg-surface p-6 text-center text-2xl font-black sm:text-3xl">🏅 {t.better.replace("{p}", String(r.better_than))}</p>
          )}

          {top.length > 0 && (
            <section className="mt-5 rounded-3xl border border-border bg-surface p-5">
              <h2 className="text-xl font-black">🎮 {t.favorite}</h2>
              <ol className="mt-3 flex flex-col gap-2">
                {top.map((g, i) => (
                  <li key={g.key}>
                    <Link href={g.href} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-2 hover:bg-surface-3">
                      <span className="w-7 text-center text-2xl font-black text-subtle">{i + 1}</span>
                      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschaubild vom Anbieter */}
                      <img src={g.cover} alt="" className="h-12 w-20 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1 truncate font-bold">{g.title}</span>
                      <span className="text-sm font-black tabular-nums text-muted">{nf.format(g.minutes)} Min.</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="mt-5 rounded-3xl border border-border bg-surface p-5">
            <h2 className="text-xl font-black">📅 {t.months}</h2>
            <div className="mt-4 flex h-40 items-end gap-1.5 sm:gap-2" role="img" aria-label={t.months}>
              {r.months.map((m, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[10px] font-bold tabular-nums text-subtle">{m > 0 ? m : ""}</span>
                  <div className="w-full rounded-t-lg bg-gradient-to-t from-violet-500 to-pink-400" style={{ height: `${Math.max(m > 0 ? 4 : 1, (m / maxMonth) * 100)}%` }} />
                  <span className="text-[10px] font-semibold text-muted">{monthNames[i]}</span>
                </div>
              ))}
            </div>
          </section>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {r.best_day && <Card title={t.bestDay} value={t.bestDayText.replace("{minutes}", String(r.best_day.minutes)).replace("{day}", dayFmt(r.best_day.day))} emoji="🚀" />}
            {r.daypart && <Card title={t.daypart} value={t.dayparts[r.daypart]} emoji="⏰" />}
            {r.weekday && <Card title={t.weekday} value={t.weekdays[r.weekday - 1] ?? ""} emoji="📆" />}
            <Card title={t.streak} value={t.streakDays.replace("{n}", String(r.streak_best))} emoji="🔥" />
            {r.champion_weeks > 0 && <Card title={t.champion} value={String(r.champion_weeks)} emoji="🏆" />}
            {r.friends > 0 && <Card title={t.friends} value={String(r.friends)} emoji="🤝" />}
            {r.guild && <Card title={t.guild} value={`[${r.guild.tag}] ${r.guild.name}`} emoji="🛡️" />}
            <Card title="Level" value={String(levelFromXp(r.total_xp).level)} emoji="⭐" />
          </div>
        </>
      )}
    </>
  );
}

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className={`rounded-3xl p-5 text-white shadow-lg ${tone}`}>
      <p className="text-4xl font-black tabular-nums sm:text-5xl">{value}</p>
      <p className="mt-1 text-sm font-bold text-white/85">{label}</p>
    </div>
  );
}

function Card({ title, value, emoji }: { title: string; value: string; emoji: string }) {
  return (
    <div className="rounded-3xl border border-border bg-surface p-5">
      <p className="text-3xl" aria-hidden="true">
        {emoji}
      </p>
      <p className="mt-2 text-sm font-bold text-muted">{title}</p>
      <p className="mt-0.5 text-xl font-black">{value}</p>
    </div>
  );
}
