"use client";

import { useEffect, useState } from "react";

const LAUNCH = Date.parse("2027-06-30T00:00:00+02:00");

/** Countdown bis zum Start (läuft im Browser, jede Sekunde) */
export function Countdown({ labels }: { labels: { days: string; hours: string; minutes: string; seconds: string; live: string } }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Zeit erst im Browser bekannt
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = now === null ? null : Math.max(0, LAUNCH - now);
  if (left === 0) return <p className="text-2xl font-black">{labels.live}</p>;
  const parts = [
    [Math.floor((left ?? 0) / 86_400_000), labels.days],
    [Math.floor(((left ?? 0) / 3_600_000) % 24), labels.hours],
    [Math.floor(((left ?? 0) / 60_000) % 60), labels.minutes],
    [Math.floor(((left ?? 0) / 1000) % 60), labels.seconds],
  ] as const;
  return (
    <div className="flex justify-center gap-2 sm:gap-3" aria-live="off">
      {parts.map(([n, l]) => (
        <div key={l} className="flex w-[4.6rem] flex-col items-center rounded-2xl bg-white/90 py-3 text-slate-900 shadow-lg sm:w-24">
          <span className="text-3xl font-black tabular-nums sm:text-4xl">{left === null ? "–" : n}</span>
          <span className="text-xs font-bold text-slate-500">{l}</span>
        </div>
      ))}
    </div>
  );
}
