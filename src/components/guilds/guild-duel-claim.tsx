"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimGuildDuel } from "@/lib/arcade/actions";

/** Knopf „+30 XP für den Sieg“ */
export function GuildDuelClaim({ claimed, labels }: { claimed: boolean; labels: { claim: string; claimed: string; needXp: string } }) {
  const router = useRouter();
  const [state, setState] = useState(claimed ? "claimed" : "idle");
  const [pending, start] = useTransition();
  if (state === "claimed") return <p className="text-sm font-black text-success">✓ {labels.claimed}</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await claimGuildDuel();
            if (r === "ok") {
              setState("claimed");
              router.refresh();
            } else setState(r);
          })
        }
        className="h-10 animate-pulse rounded-xl bg-accent px-5 text-sm font-black text-white hover:scale-105 hover:animate-none"
      >
        {labels.claim}
      </button>
      {state === "too_little" && <p className="text-xs text-muted">{labels.needXp}</p>}
    </div>
  );
}
