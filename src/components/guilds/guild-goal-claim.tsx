"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimGuildGoal } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";

/** Knopf „+50 XP abholen“ für Mitglieder, wenn das Wochenziel geschafft ist. */
export function GuildGoalClaim({
  done,
  claimed,
  enough,
  reward,
  labels,
}: {
  done: boolean;
  claimed: boolean;
  enough: boolean;
  reward: number;
  labels: { claim: string; claimed: string; needXp: string };
}) {
  const router = useRouter();
  const [state, setState] = useState(claimed ? "claimed" : "idle");
  const [pending, start] = useTransition();
  if (state === "claimed") return <p className="text-sm font-black text-success">✓ {labels.claimed}</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={!done || !enough || pending}
        onClick={() =>
          start(async () => {
            const r = await claimGuildGoal();
            if (r === "ok") {
              setState("claimed");
              router.refresh();
            } else setState(r);
          })
        }
        className={cn(
          "h-10 rounded-xl px-5 text-sm font-black transition-transform",
          done && enough ? "animate-pulse bg-accent text-white hover:scale-105 hover:animate-none" : "bg-surface-3 text-subtle",
        )}
      >
        {labels.claim.replace("{xp}", String(reward))}
      </button>
      {(!enough || state === "too_little") && <p className="text-xs text-muted">{labels.needXp}</p>}
    </div>
  );
}
