import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/community/avatar";
import { UserBadge } from "@/components/community/user-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { withLocale, type Locale, intlLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { levelFromXp } from "@/lib/levels";
import { rankTier } from "@/lib/ranks";
import { gameRankForLevel, isGameRankSystem } from "@/lib/game-ranks";
import { Podium, RankRow } from "@/components/leaderboard/podium";
import { LeaderboardTabs } from "@/components/leaderboard/tabs";
import { GuildTag } from "@/components/guilds/guild-tag";
import { PeriodNav } from "@/components/leaderboard/period-nav";
import { getPlayerBoard, toPeriod, warmBoards, PERIODS, type Period } from "@/lib/leaderboard";
import { Icon } from "@/components/ui/icon";
import { FramedAvatar, GameTitle } from "@/components/engage/framed-avatar";
import { WeekChampions } from "@/components/engage/week-champions";
import { PlayerName } from "@/components/shop/player-name";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: dict.leaderboard.title, description: dict.leaderboard.description };
}

export default async function LeaderboardPage({ searchParams }: PageProps<"/[lang]/leaderboard">) {
  const { locale, dict } = await getDictionary();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <LeaderboardTabs locale={locale} active="readers" t={dict.guilds} />
      <div className="mt-6 text-center">
        <h1 className="inline-flex items-center gap-3 text-3xl font-black tracking-tight sm:text-4xl">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft" aria-hidden="true">
            <Icon name="trophy" size={32} />
          </span>
          {dict.leaderboard.title}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted">{dict.leaderboard.description}</p>
      </div>
      <Suspense fallback={null}>
        <WeekChampions locale={locale} dict={dict} />
      </Suspense>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-[var(--radius-card)] bg-surface" />}>
        <Board locale={locale} dict={dict} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Board({ locale, dict, searchParams }: { locale: Locale; dict: Dictionary; searchParams: PageProps<"/[lang]/leaderboard">["searchParams"] }) {
  const t = dict.leaderboard;
  const sp = await searchParams;
  const period: Period = toPeriod(sp.period);
  const [user, board] = await Promise.all([getCurrentUser(), getPlayerBoard(period)]);
  warmBoards(period, "players");
  const rows = board.rows;
  const mineRow = user ? rows.find((r) => r.user_id === user.id) : undefined;
  const mine = mineRow ? { place: mineRow.place, xp: mineRow.xp, total_players: rows.length } : null;
  const owners = new Set(board.owners);
  const guilds = new Map(Object.entries(board.guilds));
  const looks = board.looks ?? {};
  const titleNames = dict.engage.cosmetics.titleNames as Record<string, string>;
  const href = (p: Period) => `${withLocale(locale, "/leaderboard")}?period=${p}`;
  const nf = new Intl.NumberFormat(intlLocale(locale));
  const reset = period === "weekly" ? t.resetWeekly : period === "monthly" ? t.resetMonthly : t.resetAll;
  const meInList = user && rows.some((r) => r.user_id === user.id);

  return (
    <>
      <PeriodNav label={t.title} active={period} items={PERIODS.map((p) => ({ key: p, href: href(p), label: t.periods[p] }))} />
      <p className="mt-2 text-center text-xs text-subtle">
        {reset}
      </p>

      {/* Eigene Platzierung */}
      <div className="mt-5 rounded-[var(--radius-card)] border border-accent/40 bg-accent-soft p-4 text-sm">
        {user ? (
          mine ? (
            <p>
              <span className="text-muted">{t.yourPosition}: </span>
              <strong className="text-lg">#{mine.place}</strong>{" "}
              <span className="text-muted">{t.of.replace("{total}", nf.format(mine.total_players))}</span>
              <span className="ml-3 font-semibold">
                {nf.format(mine.xp)} {t.xp}
              </span>
            </p>
          ) : (
            <p className="text-muted">
              {t.notRanked}{" "}
              <Link href={withLocale(locale, "/")} className="font-semibold text-accent-hover hover:underline">
                {t.startReading} →
              </Link>
            </p>
          )
        ) : (
          <p className="text-muted">
            {t.signInHint}{" "}
            <Link href={`${withLocale(locale, "/login")}?next=${encodeURIComponent(withLocale(locale, "/leaderboard"))}`} className="font-semibold text-accent-hover hover:underline">
              {t.signIn}
            </Link>
          </p>
        )}
      </div>

      <div className="mt-12">
        {rows.length === 0 ? (
          <EmptyState title={t.empty} description={reset} />
        ) : (
          (() => {
            const info = (r: (typeof rows)[number]) => {
              const { level } = levelFromXp(r.total_xp);
              const rank = gameRankForLevel(isGameRankSystem(r.rank_system) ? r.rank_system : "league", level);
              const tier = rankTier(rank.index, rank.total);
              const g = guilds.get(r.user_id);
              return { level, rank, tier, g, href: withLocale(locale, `/u/${encodeURIComponent(r.username)}`) };
            };
            const top = rows.filter((r) => Number(r.place) <= 3).slice(0, 3);
            const rest = rows.slice(top.length);
            return (
              <>
                <Podium
                  entries={top.map((r) => {
                    const x = info(r);
                    return {
                      key: r.user_id,
                      place: Number(r.place),
                      href: x.href,
                      name: <PlayerName name={r.username} color={looks[r.user_id]?.nameColor} />,
                      picture: (
                        <FramedAvatar frame={looks[r.user_id]?.frame} size={84}>
                          <Avatar url={r.avatar_url} game={looks[r.user_id]?.avatar} name={r.username} size={84} className="border-0" />
                        </FramedAvatar>
                      ),
                      round: true,
                      badge: (
                        <>
                          <span className={cn("rounded-md bg-surface-3 px-1.5 py-0.5 text-[10px] font-black uppercase", x.tier ? `rank-${x.tier}` : "text-muted")}>
                            {t.level} {x.level} · {x.rank.current.name}
                          </span>
                          {x.g && <GuildTag tag={x.g.tag} emblem={x.g.emblem} color={x.g.color} />}
                          <GameTitle id={looks[r.user_id]?.title} label={titleNames[looks[r.user_id]?.title ?? ""]} />
                        </>
                      ),
                      score: nf.format(r.xp),
                      scoreLabel: t.xp,
                      meta: null,
                      highlight: user?.id === r.user_id,
                    };
                  })}
                />
                {rest.length > 0 && (
                  <ol className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface/80">
                    {rest.map((r) => {
                      const x = info(r);
                      const isMe = user?.id === r.user_id;
                      return (
                        <RankRow
                          key={r.user_id}
                          place={Number(r.place)}
                          href={x.href}
                          picture={
                            <FramedAvatar frame={looks[r.user_id]?.frame} size={40}>
                              <Avatar url={r.avatar_url} game={looks[r.user_id]?.avatar} name={r.username} size={40} className={looks[r.user_id]?.frame && looks[r.user_id]?.frame !== "none" ? "border-0" : undefined} />
                            </FramedAvatar>
                          }
                          name={<PlayerName name={r.username} color={looks[r.user_id]?.nameColor} />}
                          badge={
                            <>
                              {isMe && <span className="rounded bg-accent px-1.5 text-[10px] font-bold uppercase text-white">{t.you}</span>}
                              {x.g && <GuildTag tag={x.g.tag} emblem={x.g.emblem} color={x.g.color} />}
                              <UserBadge isOwner={owners.has(r.user_id)} role={r.role} t={dict.badges} />
                              <GameTitle id={looks[r.user_id]?.title} label={titleNames[looks[r.user_id]?.title ?? ""]} />
                            </>
                          }
                          sub={
                            <span className={cn("font-semibold", x.tier ? `rank-${x.tier}` : "text-muted")}>
                              {t.level} {x.level} · {x.rank.current.name}
                            </span>
                          }
                          score={nf.format(r.xp)}
                          scoreLabel={t.xp}
                          highlight={isMe}
                        />
                      );
                    })}
                  </ol>
                )}
              </>
            );
          })()
        )}
        {user && mine && !meInList && (
          <p className="mt-3 text-center text-sm text-muted">
            … #{mine.place} {user.username} · {nf.format(mine.xp)} {t.xp}
          </p>
        )}
      </div>
    </>
  );
}
