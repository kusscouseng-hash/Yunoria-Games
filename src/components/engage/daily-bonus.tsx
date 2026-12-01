"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimDailyBonus } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

type Labels = { title: string; claim: string; claimed: string; streak: string; best: string; got: string; freezes: string; freezeUsed: string };

/** Tagesbonus: einmal am Tag abholen; Serie wächst, wenn man jeden Tag kommt. */
export function DailyBonus({
  claimedToday,
  streak,
  best,
  freezes = 0,
  compact = false,
  labels,
}: {
  claimedToday: boolean;
  streak: number;
  best: number;
  freezes?: number;
  /** Schmale Variante für die Startseite */
  compact?: boolean;
  labels: Labels;
}) {
  const router = useRouter();
  const [state, setState] = useState({ claimed: claimedToday, streak, best, got: 0, freezes, used: 0 });
  const [pending, start] = useTransition();
  // XP für heute (wenn noch offen) bzw. morgen: 10 + 5 je Serientag, höchstens 50
  const nextStreak = state.claimed ? state.streak + 1 : streak + 1;
  const xp = Math.min(50, 5 + 5 * nextStreak);

  function claim() {
    start(async () => {
      const r = await claimDailyBonus();
      if (r) {
        setState({ claimed: true, streak: r.streak, best: r.best, got: r.xp, freezes: r.freezes ?? state.freezes, used: r.freeze_used ?? 0 });
        router.refresh(); // Level/XP oben aktualisieren
      }
    });
  }

  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className={cn("flex shrink-0 items-center justify-center rounded-2xl", compact ? "h-9 w-9" : "h-11 w-11", state.streak > 0 ? "bg-orange-500/25" : "bg-surface-3")}
      >
        <Icon name="fire" size={compact ? 22 : 28} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black">
          {labels.title} · <span className="text-orange-600 dark:text-orange-300">{labels.streak.replace("{n}", String(state.streak))}</span>
          {state.freezes > 0 && <span className="ml-1.5 text-xs font-bold text-sky-600 dark:text-sky-300">🧊 {labels.freezes.replace("{n}", String(state.freezes))}</span>}
        </p>
        <p className="text-xs text-muted">
          {state.got > 0 ? labels.got.replace("{xp}", String(state.got)) + " " : ""}
          {state.used > 0 ? `🧊 ${labels.freezeUsed} ` : ""}
          {state.claimed ? labels.claimed.replace("{xp}", String(Math.min(50, 5 + 5 * (state.streak + 1)))) : labels.best.replace("{n}", String(state.best))}
        </p>
      </div>
      {!state.claimed && (
        <button
          type="button"
          onClick={claim}
          disabled={pending}
          className={cn(
            "shrink-0 animate-pulse rounded-full bg-orange-500 font-black text-white shadow-lg shadow-orange-500/30 transition-transform hover:scale-105 disabled:animate-none disabled:opacity-60",
            compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
          )}
        >
          {labels.claim.replace("{xp}", String(xp))}
        </button>
      )}
    </div>
  );
}
