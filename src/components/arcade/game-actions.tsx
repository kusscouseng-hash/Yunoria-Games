"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rateGame, toggleFavorite, type RatingSummary } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

type Labels = {
  favorite: string;
  unfavorite: string;
  like: string;
  dislike: string;
  share: string;
  copied: string;
  signInToUse: string;
};

/**
 * Knöpfe unter dem Spiel: Favorit (Herz), Daumen hoch/runter mit Zahlen, Teilen.
 * Ohne Anmeldung führen Herz und Daumen zur Anmeldeseite.
 */
export function GameActions({
  gameKey,
  title,
  url,
  signedIn,
  loginHref,
  initialFav,
  initialRating,
  labels,
}: {
  gameKey: string;
  title: string;
  url: string;
  signedIn: boolean;
  loginHref: string;
  initialFav: boolean;
  initialRating: RatingSummary;
  labels: Labels;
}) {
  const router = useRouter();
  const [fav, setFav] = useState(initialFav);
  const [rating, setRating] = useState(initialRating);
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();

  function needLogin() {
    if (signedIn) return false;
    router.push(loginHref);
    return true;
  }

  function onFav() {
    if (needLogin()) return;
    const next = !fav;
    setFav(next); // sofort zeigen, dann speichern
    startTransition(async () => {
      const saved = await toggleFavorite(gameKey);
      if (saved === null) setFav(!next);
      else setFav(saved);
    });
  }

  function onRate(v: 1 | -1) {
    if (needLogin()) return;
    const value = rating.mine === v ? 0 : v;
    const prev = rating;
    // sofort zeigen
    const up = rating.up - (rating.mine === 1 ? 1 : 0) + (value === 1 ? 1 : 0);
    const down = rating.down - (rating.mine === -1 ? 1 : 0) + (value === -1 ? 1 : 0);
    setRating({ up, down, mine: value });
    startTransition(async () => {
      const saved = await rateGame(gameKey, value as -1 | 0 | 1);
      setRating(saved ?? prev);
    });
  }

  async function onShare() {
    const data = { title, url };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
    } catch {
      return; // abgebrochen
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(labels.share, url);
    }
  }

  const base = "flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-bold tabular-nums transition-colors";
  const btn = cn(base, "bg-surface-2 hover:bg-surface-3");

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={onFav}
        aria-pressed={fav}
        title={signedIn ? (fav ? labels.unfavorite : labels.favorite) : labels.signInToUse}
        className={cn(base, fav ? "bg-pink-500/20 text-pink-600 dark:text-pink-300" : "bg-surface-2 hover:bg-surface-3")}
      >
        <Icon name={fav ? "heart" : "heart-empty"} size={18} />
        <span className="hidden sm:inline">{fav ? labels.unfavorite : labels.favorite}</span>
      </button>
      <button
        type="button"
        onClick={() => onRate(1)}
        aria-pressed={rating.mine === 1}
        aria-label={labels.like}
        title={signedIn ? labels.like : labels.signInToUse}
        className={cn(base, rating.mine === 1 ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300" : "bg-surface-2 hover:bg-surface-3")}
      >
        <Icon name="thumbs-up" size={18} />
        {rating.up}
      </button>
      <button
        type="button"
        onClick={() => onRate(-1)}
        aria-pressed={rating.mine === -1}
        aria-label={labels.dislike}
        title={signedIn ? labels.dislike : labels.signInToUse}
        className={cn(base, rating.mine === -1 ? "bg-red-500/20 text-red-600 dark:text-red-300" : "bg-surface-2 hover:bg-surface-3")}
      >
        <Icon name="thumbs-down" size={18} />
        {rating.down}
      </button>
      <button type="button" onClick={onShare} className={btn} aria-live="polite">
        <Icon name="link" size={18} />
        <span className="hidden sm:inline">{copied ? labels.copied : labels.share}</span>
        <span className="sr-only sm:hidden">{copied ? labels.copied : labels.share}</span>
      </button>
    </div>
  );
}
