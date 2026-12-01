import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/community/avatar";
import { FramedAvatar } from "@/components/engage/framed-avatar";
import { AddFriend } from "@/components/friends/add-friend";
import { Icon } from "@/components/ui/icon";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { allTiles } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { removeFriend, respondFriendRequest } from "@/lib/friends/actions";
import { levelFromXp } from "@/lib/levels";
import { createClient } from "@/lib/supabase/server";
import { gameLooks } from "@/lib/game-looks";
import { PlayerName } from "@/components/shop/player-name";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: dict.friends.title, robots: { index: false } };
}

export default async function FriendsPage() {
  const { locale, dict } = await getDictionary();
  const t = dict.friends;
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft">
          <Icon name="friends" size={32} />
        </span>
        {t.title}
      </h1>
      <p className="mt-2 text-muted">{t.intro}</p>
      <Suspense fallback={<div className="mt-5 h-72 animate-pulse rounded-2xl bg-surface" />}>
        <Body locale={locale} dict={dict} />
      </Suspense>
    </div>
  );
}

async function Body({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.friends;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-5 rounded-2xl border border-border bg-surface p-5 text-center">
        <Link href={`${withLocale(locale, "/login")}?next=${encodeURIComponent(withLocale(locale, "/friends"))}`} className="font-bold text-accent-hover hover:underline">
          {t.signIn}
        </Link>
      </p>
    );
  }
  const { data, error } = await (await createClient()).rpc("my_friends");
  const rows = error ? [] : (data ?? []);
  const ranking = rows.filter((r) => r.kind === "friend" || r.kind === "me").sort((a, b) => b.week_xp - a.week_xp || b.xp - a.xp);
  const incoming = rows.filter((r) => r.kind === "incoming");
  const outgoing = rows.filter((r) => r.kind === "outgoing");
  const [{ arcade }, avatars] = await Promise.all([allTiles(locale), gameLooks(rows.map((r) => r.user_id))]);
  const games = new Map(arcade.map((g) => [g.kind === "arcade" ? g.game.id.toLowerCase() : "", g]));
  // „spielt gerade“ = in den letzten 10 Minuten ein Spiel geöffnet
  const nowMs = Date.parse(new Date().toISOString());
  const btn = "h-9 rounded-lg px-3 text-sm font-bold";

  return (
    <>
      <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-2 text-lg font-black">{t.add}</h2>
        <AddFriend labels={t} />
        <p className="mt-2 text-xs text-subtle">🛡️ {t.safety}</p>
      </section>

      {incoming.length > 0 && (
        <section className="mt-5 rounded-2xl border-2 border-accent/40 bg-accent-soft p-5">
          <h2 className="mb-2 text-lg font-black">{t.incoming}</h2>
          <ul className="flex flex-col gap-2">
            {incoming.map((r) => (
              <li key={r.request_id} className="flex items-center gap-3 rounded-xl bg-surface p-2.5">
                <Avatar url={r.avatar_url} name={r.username} size={36} />
                <Link href={withLocale(locale, `/u/${r.username}`)} className="min-w-0 flex-1 truncate font-bold hover:underline">
                  {r.username}
                </Link>
                <form action={respondFriendRequest}>
                  <input type="hidden" name="id" value={r.request_id ?? ""} />
                  <input type="hidden" name="accept" value="0" />
                  <button type="submit" className={cn(btn, "bg-surface-2 text-muted hover:text-foreground")}>{t.decline}</button>
                </form>
                <form action={respondFriendRequest}>
                  <input type="hidden" name="id" value={r.request_id ?? ""} />
                  <input type="hidden" name="accept" value="1" />
                  <button type="submit" className={cn(btn, "bg-accent text-white hover:bg-accent-hover")}>{t.accept}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-black">
          <Icon name="trophy" size={22} /> {t.ranking}
        </h2>
        {ranking.length <= 1 ? (
          <p className="text-sm text-muted">{t.noFriends}</p>
        ) : null}
        <ol className="flex flex-col gap-2">
          {ranking.map((r, i) => {
            const g = r.last_game ? games.get(r.last_game) : undefined;
            const live = r.last_played ? nowMs - Date.parse(r.last_played) < 10 * 60_000 : false;
            const me = r.kind === "me";
            return (
              <li key={r.user_id} className={cn("flex items-center gap-3 rounded-xl p-2.5", me ? "bg-accent-soft ring-1 ring-accent/40" : "bg-surface-2")}>
                <span className={cn("w-7 text-center text-lg font-black", i === 0 ? "text-amber-500" : "text-subtle")}>{i + 1}</span>
                <FramedAvatar frame={r.frame} size={40}>
                  <Avatar url={r.avatar_url} game={avatars.get(r.user_id)?.avatar} name={r.username} size={40} className={r.frame && r.frame !== "none" ? "border-0" : undefined} />
                </FramedAvatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    <Link href={withLocale(locale, `/u/${r.username}`)} className="hover:underline">
                      {me ? t.you : <PlayerName name={r.username} color={avatars.get(r.user_id)?.nameColor} />}
                    </Link>{" "}
                    <span className="text-xs font-semibold text-subtle">Lv. {levelFromXp(r.xp).level}</span>
                  </p>
                  {g && (
                    <Link href={g.href} className={cn("block truncate text-xs", live ? "font-bold text-success" : "text-muted")}>
                      {live ? "🟢 " : ""}
                      {(live ? t.playing : t.lastPlayed).replace("{game}", g.title)}
                    </Link>
                  )}
                </div>
                <span className="text-sm font-black tabular-nums">{r.week_xp} XP</span>
                {!me && (
                  <form action={removeFriend}>
                    <input type="hidden" name="user" value={r.user_id} />
                    <button type="submit" title={t.remove} aria-label={t.remove} className="h-8 w-8 rounded-lg text-subtle hover:bg-surface-3 hover:text-foreground">
                      ✕
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {outgoing.length > 0 && (
        <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-2 text-sm font-bold text-muted">{t.outgoing}</h2>
          <ul className="flex flex-wrap gap-2">
            {outgoing.map((r) => (
              <li key={r.request_id} className="flex items-center gap-2 rounded-full bg-surface-2 py-1 pl-1 pr-2 text-sm">
                <Avatar url={r.avatar_url} name={r.username} size={24} />
                {r.username}
                <form action={removeFriend}>
                  <input type="hidden" name="user" value={r.user_id} />
                  <button type="submit" className="text-xs font-bold text-subtle hover:text-foreground">· {t.cancel}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
