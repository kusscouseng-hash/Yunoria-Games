"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimEventStep } from "@/lib/arcade/actions";
import type { EventStep } from "./event-steps";

/** Kompakter Event-Fortschritt: Balken + nächste abholbare Stufe als kleiner Knopf */
export function EventMini({ minutes, steps, labels }: { minutes: number; steps: EventStep[]; labels: { claim: string; progress: string } }) {
  const router = useRouter();
  const [list, setList] = useState(steps);
  const [pending, start] = useTransition();
  const max = list[list.length - 1]?.goal ?? 90;
  const shown = Math.min(minutes, max);
  const next = list.find((s) => !s.claimed && minutes >= s.goal);
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/30" title={labels.progress.replace("{m}", String(shown)).replace("{goal}", String(max))}>
        <div className="h-full rounded-full bg-white" style={{ width: `${(shown / max) * 100}%` }} />
      </div>
      {next ? (
        <button
          type="button"
          disabled={pending}
          onClick={(e) => {
            e.preventDefault();
            start(async () => {
              if (await claimEventStep(next.step)) {
                setList((l) => l.map((x) => (x.step === next.step ? { ...x, claimed: true } : x)));
                router.refresh();
              }
            });
          }}
          className="h-7 shrink-0 animate-pulse rounded-full bg-white px-2.5 text-[11px] font-black text-slate-900 hover:animate-none"
        >
          {labels.claim.replace("{xp}", String(next.xp))}
        </button>
      ) : (
        <span className="shrink-0 text-[11px] font-bold tabular-nums">
          {shown}/{max} min
        </span>
      )}
    </div>
  );
}
