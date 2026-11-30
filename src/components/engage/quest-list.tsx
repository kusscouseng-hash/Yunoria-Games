"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimWeeklyQuest } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/ui/icon";

export type Quest = { id: string; goal: number; xp: number; progress: number; claimed: boolean };

const QUEST_ICON: Record<string, IconName> = {
  explore: "compass",
  minutes: "stopwatch",
  daily: "fire",
  rate: "thumbs-up",
  favorite: "heart",
};
const QUEST_TINT: Record<string, string> = {
  explore: "#38bdf8",
  minutes: "#a78bfa",
  daily: "#fb923c",
  rate: "#34d399",
  favorite: "#f472b6",
};

type Labels = { claim: string; claimed: string; got: string; allDone: string; items: Record<string, string> };

export function QuestList({ quests, labels }: { quests: Quest[]; labels: Labels }) {
  const router = useRouter();
  const [list, setList] = useState(quests);
  const [got, setGot] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const allDone = list.length > 0 && list.every((q) => q.claimed);

  function claim(id: string) {
    setBusy(id);
    start(async () => {
      const r = await claimWeeklyQuest(id);
      setBusy(null);
      if (r) {
        setList((l) => l.map((q) => (q.id === id ? { ...q, claimed: true } : q)));
        if (r.xp) setGot((g) => ({ ...g, [id]: r.xp }));
        router.refresh(); // Level/XP oben aktualisieren
      }
    });
  }

  return (
    <>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {list.map((q) => {
          const done = q.progress >= q.goal;
          const tint = QUEST_TINT[q.id] ?? "#a78bfa";
          return (
            <li
              key={q.id}
              className={cn("flex flex-col gap-2 rounded-xl border p-3", q.claimed ? "border-transparent bg-surface-2/60" : "border-border bg-surface-2")}
            >
              <div className="flex items-center gap-2.5">
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", q.claimed && "grayscale")} style={{ background: `${tint}38` }}>
                  <Icon name={QUEST_ICON[q.id] ?? "star"} size={22} />
                </span>
                <p className={cn("text-sm font-bold leading-tight", q.claimed && "text-muted line-through decoration-2")}>{labels.items[q.id]}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={q.goal} aria-valuenow={q.progress}>
                  <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(q.progress / q.goal) * 100}%`, background: tint }} />
                </div>
                <span className="text-xs font-bold tabular-nums text-muted">
                  {q.progress}/{q.goal}
                </span>
              </div>
              {q.claimed ? (
                <span className="flex h-8 items-center justify-center gap-1 rounded-lg text-xs font-black text-success">
                  ✓ {got[q.id] ? labels.got.replace("{xp}", String(got[q.id])) : labels.claimed}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => claim(q.id)}
                  disabled={!done || busy === q.id}
                  className={cn(
                    "h-8 rounded-lg text-xs font-black transition-all",
                    done ? "animate-pulse bg-accent text-white hover:bg-accent-hover hover:animate-none" : "bg-surface-3 text-subtle",
                  )}
                >
                  {labels.claim.replace("{xp}", String(q.xp))}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {allDone && <p className="mt-3 text-center text-sm font-bold text-success">{labels.allDone}</p>}
    </>
  );
}
