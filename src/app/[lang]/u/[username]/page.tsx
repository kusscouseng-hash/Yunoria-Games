import { Suspense } from "react";
import { BadgesCard } from "@/components/engage/badge-list";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/community/avatar";
import { UserBadge } from "@/components/community/user-badge";
import { GuildCard } from "@/components/guilds/guild-card";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { withLocale, type Locale, intlLocale, tr } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { cn } from "@/lib/cn";
import { GAME_RANK_SYSTEMS, gameRankForLevel, isGameRankSystem } from "@/lib/game-ranks";
import { VISIBLE_GAMES } from "@/lib/games/registry";
import { guildTagsFor } from "@/lib/guilds/queries";
import { levelFromXp } from "@/lib/levels";
import { rankTier } from "@/lib/ranks";
import { createClient } from "@/lib/supabase/server";
import { FramedAvatar, GameTitle } from "@/components/engage/framed-avatar";
import { FriendButton } from "@/components/friends/friend-button";
import { getCurrentUser } from "@/lib/auth/session";
import { bannerStyle } from "@/lib/shop";
import { ShareButton } from "@/components/shop/share-button";
import { PlayerName } from "@/components/shop/player-name";

type Params = PageProps<"/[lang]/u/[username]">["params"];

export async function generateMetadata({ params }: PageProps<"/[lang]/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  const name = decodeURIComponent(username);
  // Teilen-Bild für Vorschauen in Chats (WhatsApp, Discord …)
  const image = /^[A-Za-z0-9_]{3,20}$/.test(name) ? [{ url: `/api/share/${name}`, width: 1200, height: 630 }] : undefined;
  return { title: name, robots: { index: false }, openGraph: { title: name, images: image }, twitter: { card: "summary_large_image", images: image?.map((i) => i.url) } };
}

export default async function ProfilePage({ params }: PageProps<"/[lang]/u/[username]">) {
  const { locale, dict } = await getDictionary();
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface" />}>
        <Profile locale={locale} dict={dict} params={params} />
      </Suspense>
    </div>
  );
}

async function Profile({ locale, dict, params }: { locale: Locale; dict: Dictionary; params: Params }) {
  const { username } = await params;
  const name = decodeURIComponent(username);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) notFound();
  const supabase = await createClient();
  const { data: p } = await supabase.from("profiles").select("*").eq("username", name).maybeSingle();
  if (!p) notFound();

  const [guildMap, { data: game }, { data: bests }, { data: champ }] = await Promise.all([
    guildTagsFor([p.id]),
    supabase.from("game_profiles").select("*").eq("user_id", p.id).maybeSingle(),
    supabase.from("game_best_scores").select("game, score").eq("user_id", p.id),
    supabase.rpc("champion_stats", { p_user: p.id }),
  ]);
  const champs = (champ ?? null) as { weeks: number; wins: number } | null;
  const banner = bannerStyle(game?.banner);
  const guild = guildMap.get(p.id) ?? null;
  const system = game && isGameRankSystem(game.rank_system) ? game.rank_system : "league";
  const lvl = levelFromXp(game?.xp ?? 0);
  const rank = gameRankForLevel(system, lvl.level);
  const tier = rankTier(rank.index, rank.total);
  const best = new Map((bests ?? []).map((b) => [b.game, b.score]));
  const t = dict.profile;
  const g = dict.games;
  const nf = new Intl.NumberFormat(intlLocale(locale));
  const since = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" }).format(new Date(p.created_at));

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden p-6">
        {banner && <div className="-mx-6 -mt-6 mb-[-2.5rem] h-28" style={{ background: banner }} data-testid="profile-banner" />}
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <FramedAvatar frame={(game as { frame?: string } | null)?.frame} size={96} className="self-start sm:self-center">
            <Avatar url={p.avatar_url} game={game?.avatar} name={p.username} size={96} className={(game as { frame?: string } | null)?.frame && (game as { frame?: string }).frame !== "none" ? "border-0" : "border-2 border-accent/60"} />
          </FramedAvatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-black">
                <PlayerName name={p.username} color={game?.name_color} />
              </h1>
              <UserBadge isOwner={p.is_owner} role={p.role} t={dict.badges} />
              <GameTitle
                id={(game as { title?: string | null } | null)?.title}
                label={(dict.engage.cosmetics.titleNames as Record<string, string>)[(game as { title?: string | null } | null)?.title ?? ""]}
              />
            </div>
            <p className={cn("mt-1 text-sm font-semibold", tier ? `rank-${tier}` : "text-accent-hover")}>
              {GAME_RANK_SYSTEMS[system].label} · {t.level.replace("{level}", String(lvl.level)).replace("{rank}", rank.current.name)}
            </p>
            {champs && champs.weeks > 0 && (
              <p className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-700 dark:text-amber-300">
                🏆 {dict.champions.badge.replace("{n}", String(champs.weeks))}
                {champs.wins > 0 && <span>· {dict.champions.wins.replace("{n}", String(champs.wins))}</span>}
              </p>
            )}
            <p className="mt-1 text-xs text-subtle">
              {t.memberSince.replace("{date}", since)} · {g.gamesPlayed.replace("{n}", nf.format(game?.games_played ?? 0))}
            </p>
            <ProgressBar className="mt-3 max-w-sm" value={lvl.xpIntoLevel} max={lvl.xpForNext} label={dict.auth.account.level} />
            <div className="flex flex-wrap items-center gap-2">
              <Suspense fallback={null}>
                <ProfileFriend userId={p.id} username={p.username} dict={dict} />
              </Suspense>
              <ShareButton
                imagePath={`/api/share/${encodeURIComponent(p.username)}`}
                pagePath={withLocale(locale, `/u/${encodeURIComponent(p.username)}`)}
                text={dict.engage.levelUp.shareProfileText}
                labels={{ share: dict.engage.levelUp.shareProfile, saved: dict.engage.levelUp.shareSaved }}
                className="mt-3 h-10 bg-surface-2 px-4 text-sm text-foreground hover:bg-surface-3"
              />
            </div>
          </div>
        </div>
        <div className="mt-5 border-t border-border pt-4">
          <h2 className="text-sm font-bold text-muted">{t.bio}</h2>
          <p className="mt-1 whitespace-pre-line break-words text-sm">{p.bio || <span className="text-subtle">{t.noBio}</span>}</p>
        </div>
      </Card>

      <GuildCard guild={guild} locale={locale} dict={dict} />

      <Suspense fallback={null}>
        <BadgesCard userId={p.id} dict={dict} />
      </Suspense>

      {VISIBLE_GAMES.length > 0 && (
      <Card className="p-5">
        <h2 className="text-lg font-bold">{g.yourBests.replace(/^(Your|Deine) /, "")}</h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {VISIBLE_GAMES.map((gm) => (
            <li key={gm.slug}>
              <Link href={withLocale(locale, `/play/${gm.slug}`)} className="flex items-center justify-between rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-sm hover:border-accent/60">
                <span className="font-semibold">{tr(gm.title, locale)}</span>
                <span className="font-bold tabular-nums" style={{ color: gm.accent }}>{best.has(gm.slug) ? nf.format(best.get(gm.slug)!) : "–"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      )}
    </div>
  );
}

/** „Als Freund hinzufügen“ – nur für angemeldete Besucher auf fremden Profilen */
async function ProfileFriend({ userId, username, dict }: { userId: string; username: string; dict: Dictionary }) {
  const me = await getCurrentUser();
  if (!me || me.id === userId) return null;
  const { data, error } = await (await createClient()).rpc("friend_status", { p_user: userId });
  if (error) return null;
  const status = (["none", "pending_out", "pending_in", "friends"] as const).find((x) => x === data) ?? "none";
  return (
    <div className="mt-3">
      <FriendButton username={username} status={status} labels={dict.friends} />
    </div>
  );
}
