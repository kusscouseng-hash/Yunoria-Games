import { Suspense } from "react";
import Link from "next/link";
import { Avatar } from "@/components/community/avatar";
import { GuildEmblem } from "@/components/guilds/guild-tag";
import { Mosaic, TileRow } from "@/components/tiles/tile-grids";
import { ButtonLink } from "@/components/ui/button";
import { DailyBonus } from "@/components/engage/daily-bonus";
import { WeeklyQuests } from "@/components/engage/weekly-quests";
import { EventCard } from "@/components/engage/event-card";
import { GameOfDayCard } from "@/components/engage/game-of-day";
import { GuildOfWeek } from "@/components/engage/guild-of-week";
import { ProgressBar } from "@/components/ui/progress-bar";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import {
  CATEGORY_ICON,
  CATEGORY_TINT,
  SITE_CATEGORIES,
  allTiles,
  byCategory,
  newest, multiplayer } from "@/lib/catalog";
import { GAME_RANK_SYSTEMS, gameRankForLevel } from "@/lib/game-ranks";
import { getGuildBoard } from "@/lib/guilds/queries";
import { levelFromXp } from "@/lib/levels";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { GuildColor } from "@/lib/supabase/database.types";
import { Icon } from "@/components/ui/icon";
import { FramedAvatar } from "@/components/engage/framed-avatar";
import { gameLooks } from "@/lib/game-looks";
import { PlayerName } from "@/components/shop/player-name";
import { WrappedBanner } from "@/components/wrapped/wrapped-banner";

export default async function HomePage() {
  const { locale, dict } = await getDictionary();
  const b = dict.browse;
  const data = await allTiles(locale);
  const featured = data.arcade.filter((t) => t.kind === "arcade" && t.featured);
  const top = data.all
    .filter((t) => !(t.kind === "arcade" && t.featured))
    .slice(0, 12);

  return (
    <div className="w-full space-y-9 px-4 py-5 sm:px-6">
      <h1 className="sr-only">{b.forYou}</h1>
      <Suspense
        fallback={<div className="h-16 animate-pulse rounded-2xl bg-surface" />}
      >
        <MyStrip locale={locale} dict={dict} />
      </Suspense>
      <Suspense fallback={null}>
        <ContinueCard locale={locale} dict={dict} />
      </Suspense>
      <Suspense fallback={null}>
        <WrappedBanner locale={locale} dict={dict} />
      </Suspense>
      <Suspense fallback={null}>
        <EventCard locale={locale} dict={dict} />
      </Suspense>
      <Suspense fallback={null}>
        <GameOfDayCard locale={locale} dict={dict} />
      </Suspense>

      {/* Abteilungen gleich oben – bunte Knöpfe für jede Kategorie */}
      <nav
        aria-label={b.categoriesTitle}
        className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:flex-wrap sm:px-6"
      >
        {SITE_CATEGORIES.map((cat) => (
          <Link
            key={cat}
            href={withLocale(locale, `/c/${cat}`)}
            className="flex shrink-0 items-center gap-2 rounded-2xl border border-border bg-surface py-2 pl-2 pr-4 text-sm font-bold transition-transform hover:-translate-y-0.5 hover:border-border-strong"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ background: `${CATEGORY_TINT[cat]}38`, boxShadow: `inset 0 0 0 2px ${CATEGORY_TINT[cat]}66` }}
            >
              <Icon name={CATEGORY_ICON[cat]} size={24} />
            </span>
            {b.categories[cat]}
          </Link>
        ))}
      </nav>

      <Suspense fallback={null}>
        <RecentRow locale={locale} dict={dict} />
      </Suspense>
      <Suspense fallback={null}>
        <FavoritesRow locale={locale} dict={dict} />
      </Suspense>

      {featured.length > 0 && (
        <TileRow
          size="lg"
          title={b.featuredRow}
          icon="gem"
          tint="#a78bfa"
          showAll={b.showAll}
          prevLabel={b.prev}
          nextLabel={b.next}
          tiles={featured.slice(0, 24)}
          originalLabel={b.original}
        />
      )}
      <TileRow
        size="lg"
        title={b.popularRow}
        icon={CATEGORY_ICON.popular}
        tint={CATEGORY_TINT.popular}
        href={withLocale(locale, "/c/popular")}
        showAll={b.showAll}
        prevLabel={b.prev}
        nextLabel={b.next}
        tiles={top}
        originalLabel={b.original}
      />
      <Suspense fallback={null}>
        <WeeklyQuests locale={locale} dict={dict} compact />
      </Suspense>
      <Suspense fallback={null}>
        <TopRatedRow locale={locale} dict={dict} />
      </Suspense>
      <TileRow
        title={b.newRow}
        icon={CATEGORY_ICON.new}
        tint={CATEGORY_TINT.new}
        href={withLocale(locale, "/c/new")}
        showAll={b.showAll}
        prevLabel={b.prev}
        nextLabel={b.next}
        tiles={newest(data.all).slice(0, 16)}
        originalLabel={b.original}
      />
      <TileRow
        title={b.collections.multiplayer}
        icon={CATEGORY_ICON.multiplayer}
        tint={CATEGORY_TINT.multiplayer}
        href={withLocale(locale, "/c/multiplayer")}
        showAll={b.showAll}
        prevLabel={b.prev}
        nextLabel={b.next}
        tiles={multiplayer(data.all).slice(0, 16)}
        originalLabel={b.original}
        size="lg"
      />
      {SITE_CATEGORIES.map((cat) => (
        <TileRow
          key={cat}
          title={b.categories[cat]}
          icon={CATEGORY_ICON[cat]}
          tint={CATEGORY_TINT[cat]}
          href={withLocale(locale, `/c/${cat}`)}
          showAll={b.showAll}
          prevLabel={b.prev}
          nextLabel={b.next}
          tiles={byCategory(data.all, cat).slice(0, 16)}
          originalLabel={b.original}
        />
      ))}

      {data.all.length > 12 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2.5 text-xl font-black tracking-tight sm:text-2xl">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft ring-2 ring-accent/30"
            >
              <Icon name="games" size={26} />
            </span>
            {b.allRow}
          </h2>
          {/* Höchstens 120, damit die Startseite schnell lädt – alle Spiele gibt es seitenweise unter „Beliebt“ */}
          <Mosaic tiles={data.all.slice(12, 132)} originalLabel={b.original} />
          <div className="mt-5 text-center">
            <ButtonLink
              href={withLocale(locale, "/c/popular")}
              variant="secondary"
            >
              {b.showAll} →
            </ButtonLink>
          </div>
        </section>
      )}

      <section className="grid gap-5 md:grid-cols-2">
        <Suspense
          fallback={
            <div className="h-72 animate-pulse rounded-2xl bg-surface" />
          }
        >
          <TopPlayers locale={locale} dict={dict} />
        </Suspense>
        <Suspense
          fallback={
            <div className="h-72 animate-pulse rounded-2xl bg-surface" />
          }
        >
          <TopGuilds locale={locale} dict={dict} />
        </Suspense>
      </section>
    </div>
  );
}

/** „Zuletzt gespielt“ – am Konto gespeichert, nur für angemeldete Spieler */
/** Große Karte „Weiterspielen“ mit dem zuletzt gespielten Spiel (nur angemeldet). */
async function ContinueCard({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("game_recent").select("game_key").eq("user_id", user.id).order("played_at", { ascending: false }).limit(1);
  const key = data?.[0]?.game_key;
  if (!key) return null;
  const [tile] = await tilesForKeys(locale, [key]);
  if (!tile || tile.kind !== "arcade") return null;
  const b = dict.browse;
  return (
    <Link
      href={tile.href}
      className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-3 shadow-sm transition-transform hover:-translate-y-0.5 sm:gap-5 sm:p-4"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschaubild des Partners */}
      <img src={tile.cover} alt="" className="h-20 w-28 shrink-0 rounded-xl object-cover sm:h-24 sm:w-36" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-accent-hover">
          <Icon name="joystick" size={16} /> {b.continueTitle}
        </p>
        <p className="mt-1 truncate text-lg font-black sm:text-2xl">{tile.title}</p>
        <p className="text-xs text-subtle">{b.categories[tile.category]}</p>
      </div>
      <span className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-accent px-5 font-black text-white shadow-lg transition-transform group-hover:scale-105">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
        <span className="hidden sm:inline">{b.continuePlay}</span>
      </span>
    </Link>
  );
}

async function RecentRow({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("game_recent")
    .select("game_key")
    .eq("user_id", user.id)
    .order("played_at", { ascending: false })
    .limit(16);
  if (!data?.length) return null;
  const { arcade } = await allTiles(locale);
  const byKey = new Map(
    arcade.map((t) => [
      t.kind === "arcade" ? t.game.id.toLowerCase() : t.key,
      t,
    ]),
  );
  const tiles = data
    .map((r) => byKey.get(r.game_key))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const b = dict.browse;
  return (
    <TileRow
      title={b.recentRow}
      icon="joystick"
      tint="#38bdf8"
      showAll={b.showAll}
      prevLabel={b.prev}
      nextLabel={b.next}
      tiles={tiles}
      originalLabel={b.original}
    />
  );
}

/** Heute und gestern als JJJJ-MM-TT in deutscher Zeit (wie die Datenbank rechnet) */
function berlinDays() {
  const fmt = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const now = Date.now();
  return { todayStr: fmt(new Date(now)), yesterdayStr: fmt(new Date(now - 864e5)) };
}

/** Spiel-Schlüssel (aus der Datenbank) → Kacheln aus dem Katalog */
async function tilesForKeys(locale: Locale, keys: string[]) {
  const { arcade } = await allTiles(locale);
  const byKey = new Map(
    arcade.map((t) => [
      t.kind === "arcade" ? t.game.id.toLowerCase() : t.key,
      t,
    ]),
  );
  return keys
    .map((k) => byKey.get(k))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
}

/** „Deine Favoriten“ – nur angemeldet */
async function FavoritesRow({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("game_favorites")
    .select("game_key")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);
  if (!data?.length) return null;
  const tiles = await tilesForKeys(
    locale,
    data.map((r) => r.game_key),
  );
  const b = dict.browse;
  return (
    <TileRow
      title={dict.engage.favoritesRow}
      icon="heart"
      tint="#f472b6"
      showAll={b.showAll}
      prevLabel={b.prev}
      nextLabel={b.next}
      tiles={tiles}
      originalLabel={b.original}
    />
  );
}

/** „Am besten bewertet“ – erscheint, sobald genug Stimmen da sind */
async function TopRatedRow({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const { data } = await createPublicClient().rpc("top_rated_games", {
    p_limit: 20,
  });
  if (!data?.length) return null;
  const tiles = await tilesForKeys(
    locale,
    data.map((r) => r.game_key),
  );
  if (tiles.length < 3) return null;
  const b = dict.browse;
  return (
    <TileRow
      title={dict.engage.topRatedRow}
      icon="thumbs-up"
      tint="#34d399"
      showAll={b.showAll}
      prevLabel={b.prev}
      nextLabel={b.next}
      tiles={tiles}
      originalLabel={b.original}
    />
  );
}

/** Schmale Leiste oben: eigenes Level und Tages-XP – oder Einladung zum Mitmachen. */
async function MyStrip({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.games;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-accent/30 bg-gradient-to-r from-accent-soft to-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-black">{t.heroTitle}</p>
          <p className="text-sm text-muted">{t.heroText}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <ButtonLink href={withLocale(locale, "/register")} size="sm">
            {dict.auth.register.submit}
          </ButtonLink>
          <ButtonLink
            href={withLocale(locale, "/login")}
            size="sm"
            variant="secondary"
          >
            {dict.nav.login}
          </ButtonLink>
        </div>
      </div>
    );
  }
  const lvl = levelFromXp(user.gameXp);
  const rank = gameRankForLevel(user.gameRankSystem, lvl.level);
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_game_stats");
  const stats = (data ?? {}) as { today_xp?: number; daily_cap?: number };
  const today = stats.today_xp ?? 0;
  const cap = stats.daily_cap ?? 200;
  // Tagesbonus-Serie: zählt nur, wenn zuletzt heute oder gestern abgeholt (deutsche Zeit)
  const { data: st } = await supabase
    .from("game_streaks")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  const { todayStr, yesterdayStr } = berlinDays();
  const claimedToday = st?.last_day === todayStr;
  // Mit „Eis“ (Migration G19) überlebt die Serie so viele verpasste Tage, wie man Eis hat
  const freezes = (st as { freezes?: number } | null)?.freezes ?? 0;
  const missed = st?.last_day ? Math.round((Date.parse(todayStr) - Date.parse(st.last_day)) / 86_400_000) - 1 : 99;
  const alive = claimedToday || st?.last_day === yesterdayStr || (missed >= 1 && missed <= freezes);
  const g = dict.engage;
  return (
    <div className="grid gap-3 rounded-2xl border border-border bg-surface p-3 sm:p-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-center xl:gap-5">
      <Link
        href={withLocale(locale, "/account")}
        className="grid items-center gap-3 rounded-xl transition-opacity hover:opacity-90 sm:grid-cols-[auto_1fr_1fr] sm:gap-5"
      >
        <div className="flex items-center gap-3">
          <FramedAvatar frame={user.gameFrame} size={44}>
            <Avatar
              url={user.avatarUrl}
              game={user.gameAvatar}
              name={user.username}
              size={44}
              className={user.gameFrame && user.gameFrame !== "none" ? "border-0" : "border-2 border-accent/60"}
            />
          </FramedAvatar>
          <div className="min-w-0">
            <p className="truncate font-bold">{user.username}</p>
            <p className="text-xs font-semibold text-accent-hover">
              {GAME_RANK_SYSTEMS[user.gameRankSystem].label} ·{" "}
              {rank.current.name}
            </p>
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs text-muted">
            <span className="font-bold text-foreground">Lv. {lvl.level}</span>
            <span>
              {lvl.xpForNext - lvl.xpIntoLevel} XP → Lv. {lvl.level + 1}
            </span>
          </div>
          <ProgressBar
            className="mt-1.5"
            value={lvl.xpIntoLevel}
            max={lvl.xpForNext}
            label={dict.auth.account.level}
          />
        </div>
        <div>
          <p className="text-xs text-muted">
            {t.todayXp
              .replace("{today}", String(today))
              .replace("{cap}", String(cap))}
          </p>
          <ProgressBar
            className="mt-1.5"
            value={today}
            max={cap}
            label={t.gameXp}
          />
        </div>
      </Link>
      <div className="border-t border-border pt-3 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
        <DailyBonus
          claimedToday={claimedToday}
          streak={alive ? (st?.current ?? 0) : 0}
          best={st?.best ?? 0}
          freezes={freezes}
          labels={{
            title: g.dailyTitle,
            claim: g.dailyClaim,
            claimed: g.dailyClaimed,
            streak: g.dailyStreak,
            best: g.dailyBest,
            got: g.dailyGot,
            freezes: g.dailyFreezes,
            freezeUsed: g.dailyFreezeUsed,
          }}
        />
      </div>
    </div>
  );
}

async function TopPlayers({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.games;
  const { data } = await createPublicClient().rpc("game_leaderboard", {
    p_period: "weekly",
    p_limit: 5,
  });
  const rows = data ?? [];
  const avatars = await gameLooks(rows.map((r) => r.user_id));
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-lg font-black">{t.topPlayers}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t.noScores}</p>
      ) : (
        <ol className="mt-3 divide-y divide-border">
          {rows.map((r) => (
            <li key={r.user_id}>
              <Link
                href={withLocale(
                  locale,
                  `/u/${encodeURIComponent(r.username)}`,
                )}
                className="flex items-center gap-3 py-2.5 hover:text-accent-hover"
              >
                <span className="w-6 text-sm font-black text-subtle">
                  {r.place}
                </span>
                <Avatar url={r.avatar_url} game={avatars.get(r.user_id)?.avatar} name={r.username} size={34} />
                <PlayerName name={r.username} color={avatars.get(r.user_id)?.nameColor} className="flex-1 truncate font-semibold" />
                <span className="text-sm font-bold tabular-nums">
                  {r.xp} XP
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <Link
        href={withLocale(locale, "/leaderboard")}
        className="mt-3 inline-block text-sm font-semibold text-accent-hover hover:underline"
      >
        {t.fullRanking} →
      </Link>
    </div>
  );
}

async function TopGuilds({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.games;
  const rows = ((await getGuildBoard("weekly", 5)) ?? []).slice(0, 5);
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-lg font-black">{t.topGuilds}</h2>
      <div className="mt-3">
        <GuildOfWeek locale={locale} dict={dict} />
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t.noScores}</p>
      ) : (
        <ol className="mt-3 divide-y divide-border">
          {rows.map((g) => (
            <li key={g.guild_id}>
              <Link
                href={withLocale(locale, `/guilds/${g.tag}`)}
                className="flex items-center gap-3 py-2.5 hover:text-accent-hover"
              >
                <span className="w-6 text-sm font-black text-subtle">
                  {g.place}
                </span>
                <GuildEmblem
                  image={g.image_url}
                  tag={g.tag}
                  color={g.color as GuildColor}
                  size={34}
                />
                <span className="flex-1 truncate font-semibold">{g.name}</span>
                <span className="text-sm font-bold tabular-nums">
                  {g.xp} XP
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <Link
        href={withLocale(locale, "/leaderboard/guilds")}
        className="mt-3 inline-block text-sm font-semibold text-accent-hover hover:underline"
      >
        {t.fullRanking} →
      </Link>
    </div>
  );
}
