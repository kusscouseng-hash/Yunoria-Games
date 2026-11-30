"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimEventStep } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";

export type EventStep = { step: number; goal: number; xp: number; claimed: boolean };
type Labels = { progress: string; claim: string; claimed: string; reward: string };

/** Fortschrittsbalken mit drei Stufen zum Abholen. */
export function EventSteps({ minutes, steps, labels }: { minutes: number; steps: EventStep[]; labels: Labels }) {
  const router = useRouter();
  const [list, setList] = useState(steps);
  const [busy, setBusy] = useState(0);
  const [, start] = useTransition();
  const max = list[list.length - 1]?.goal ?? 90;
  const shown = Math.min(minutes, max);

  return (
    <div className="rounded-xl bg-black/20 p-3 backdrop-blur-sm">
      <p className="text-xs font-bold">{labels.progress.replace("{m}", String(shown)).replace("{goal}", String(max))}</p>
      <div className="relative mt-2 h-3 rounded-full bg-white/25">
        <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${(shown / max) * 100}%` }} />
        {list.map((s) => (
          <span key={s.step} className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded bg-white/80" style={{ left: `calc(${(s.goal / max) * 100}% - 2px)` }} aria-hidden="true" />
        ))}
      </div>
      <ul className="mt-2.5 grid grid-cols-3 gap-1.5">
        {list.map((s) => {
          const done = minutes >= s.goal;
          return (
            <li key={s.step} className="text-center">
              <p className="text-[11px] font-bold text-white/90">{s.goal} min</p>
              {s.claimed ? (
                <span className="mt-1 flex h-8 items-center justify-center rounded-lg bg-white/30 text-xs font-black">✓ {labels.claimed}</span>
              ) : (
                <button
                  type="button"
                  disabled={!done || busy === s.step}
                  onClick={() => {
                    setBusy(s.step);
                    start(async () => {
                      const r = await claimEventStep(s.step);
                      setBusy(0);
                      if (r) {
                        setList((l) => l.map((x) => (x.step === s.step ? { ...x, claimed: true } : x)));
                        router.refresh();
                      }
                    });
                  }}
                  className={cn(
                    "mt-1 h-8 w-full rounded-lg text-xs font-black transition-transform",
                    done ? "animate-pulse bg-white text-slate-900 hover:scale-105 hover:animate-none" : "bg-white/15 text-white/70",
                  )}
                >
                  {labels.claim.replace("{xp}", String(s.xp))}
                </button>
              )}
              {s.step === 3 && <p className="mt-1 text-[10px] font-semibold leading-tight text-white/90">{labels.reward}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
