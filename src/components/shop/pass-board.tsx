"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { claimPass } from "@/lib/shop-actions";
import { AVATAR_BUILDER, DEFAULT_AVATAR, bannerStyle } from "@/lib/shop";
import { cn } from "@/lib/cn";
import { GameAvatar } from "./game-avatar";

export type PassState = {
  season: string;
  days_left: number;
  xp: number;
  per_tier: number;
  tier: number;
  claimed: number[];
  rewards: { tier: number; coins: number; item?: string }[];
};

/** Saison-Pass: 30 Stufen, alles Erreichte auf einmal abholen */
export function PassBoard({ initial, labels, itemNames }: { initial: PassState; labels: Dictionary["pass"]; itemNames: Record<string, string> }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [got, setGot] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const open = s.rewards.filter((r) => r.tier <= s.tier && !s.claimed.includes(r.tier)).length;
  const maxed = s.tier >= 30;
  const into = s.xp - s.tier * s.per_tier;

  return (
    <>
      <section className="mt-5 rounded-2xl border border-border bg-gradient-to-br from-violet-500/15 via-pink-500/10 to-amber-400/15 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-bold text-muted">
            {labels.season.replace("{s}", s.season)} · {labels.daysLeft.replace("{n}", String(s.days_left))}
          </p>
          <p className="text-2xl font-black">{labels.tier.replace("{n}", String(s.tier))}</p>
        </div>
        {maxed ? (
          <p className="mt-3 font-black text-success">🎉 {labels.maxed}</p>
        ) : (
          <>
            <div className="mt-3 h-4 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full rounded-full bg-gradient-to-r from-violet-500 via-pink-500 to-amber-400" style={{ width: `${(into / s.per_tier) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs font-semibold text-muted">
              {labels.progress.replace("{xp}", String(into)).replace("{next}", String(s.per_tier)).replace("{n}", String(s.tier + 1))}
            </p>
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pending || open === 0}
            onClick={() =>
              start(async () => {
                const r = await claimPass();
                if (r) {
                  setGot(r.coins);
                  setS((p) => ({ ...p, claimed: [...p.claimed, ...p.rewards.filter((x) => x.tier <= p.tier).map((x) => x.tier)] }));
                  router.refresh();
                }
              })
            }
            className={cn("h-11 rounded-full px-6 text-sm font-black text-white", open > 0 ? "animate-pulse bg-accent hover:animate-none hover:bg-accent-hover" : "bg-surface-3 text-subtle")}
          >
            {labels.claim} {open > 0 ? `(${open})` : ""}
          </button>
          {got !== null && <p className="text-sm font-black text-success">{labels.got.replace("{coins}", String(got))}</p>}
        </div>
      </section>

      <ol className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-6">
        {s.rewards.map((r0) => {
          // Baukasten aus: Krone/Pixel-Brille werden weiter vergeben (für später), aber nur die Coins angezeigt
          const r = !AVATAR_BUILDER && r0.item && r0.item !== "cosmos" ? { tier: r0.tier, coins: r0.coins } : r0;
          const done = s.claimed.includes(r.tier);
          const ready = !done && r.tier <= s.tier;
          return (
            <li
              key={r.tier}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-2xl border-2 p-2.5 text-center",
                r.item ? "border-amber-400 bg-amber-400/10" : "border-border bg-surface",
                ready && "ring-2 ring-accent ring-offset-2 ring-offset-background",
                r.tier > s.tier && "opacity-60",
              )}
            >
              <span className="text-[11px] font-black text-subtle">{labels.tier.replace("{n}", String(r.tier))}</span>
              {r.item ? (
                <>
                  {r.item === "cosmos" ? (
                    <span className="block h-12 w-12 rounded-lg" style={{ background: bannerStyle("cosmos") ?? undefined }} />
                  ) : (
                    <span className="overflow-hidden rounded-full">
                      <GameAvatar cfg={{ ...DEFAULT_AVATAR, [r.item === "crown" ? "hat" : "glasses"]: r.item }} size={48} />
                    </span>
                  )}
                  <span className="text-[11px] font-bold">{itemNames[r.item] ?? r.item}</span>
                  <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-300">{labels.special}</span>
                </>
              ) : (
                <>
                  <span className="text-2xl">🪙</span>
                  <span className="text-xs font-black">{labels.coins.replace("{n}", String(r.coins))}</span>
                </>
              )}
              {done && <span className="absolute right-1.5 top-1.5 text-sm text-success">✓</span>}
            </li>
          );
        })}
      </ol>
    </>
  );
}
