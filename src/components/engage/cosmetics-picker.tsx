"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setGameCosmetics } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";
import { FRAMES, TITLES, titleColor, type Requirement } from "@/lib/cosmetics";
import { FramedAvatar } from "./framed-avatar";

type Labels = {
  frames: string;
  titles: string;
  save: string;
  saved: string;
  error: string;
  noTitle: string;
  locked: string;
  frameNames: Record<string, string>;
  titleNames: Record<string, string>;
  req: Record<Exclude<Requirement["kind"], "none">, string>;
  eventNames?: Record<string, string>;
};

/** Auswahl von Rahmen und Titel. Gesperrtes ist sichtbar (mit Bedingung), aber nicht wählbar. */
export function CosmeticsPicker({
  avatar,
  frame,
  title,
  unlockedFrames,
  unlockedTitles,
  labels,
}: {
  avatar: React.ReactNode;
  frame: string;
  title: string;
  unlockedFrames: string[];
  unlockedTitles: string[];
  labels: Labels;
}) {
  const router = useRouter();
  const [f, setF] = useState(frame);
  const [t, setT] = useState(title);
  const [msg, setMsg] = useState<"" | "saved" | "error">("");
  const [pending, start] = useTransition();
  const reqText = (r: Requirement) =>
    r.kind === "none"
      ? ""
      : r.kind === "event"
        ? labels.req.event.replace("{event}", labels.eventNames?.[r.id] ?? r.id)
        : labels.req[r.kind].replace("{n}", "n" in r ? String(r.n) : "");
  const changed = f !== frame || t !== title;

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold text-muted">{labels.frames}</p>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
          {FRAMES.map((x) => {
            const open = unlockedFrames.includes(x.id);
            return (
              <li key={x.id}>
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => setF(x.id)}
                  aria-pressed={f === x.id}
                  title={open ? labels.frameNames[x.id] : labels.locked.replace("{req}", reqText(x.req))}
                  className={cn(
                    "flex w-full flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-colors",
                    f === x.id ? "border-accent bg-accent-soft" : "border-border bg-surface-2 hover:border-border-strong",
                    !open && "cursor-not-allowed opacity-50",
                  )}
                >
                  <FramedAvatar frame={x.id} size={44}>
                    <span className={cn("block h-11 w-11 rounded-full bg-surface-3", !open && "grayscale")}>{avatar}</span>
                  </FramedAvatar>
                  <span className="text-[11px] font-bold leading-tight">{labels.frameNames[x.id]}</span>
                  {!open && <span className="text-[10px] leading-tight text-subtle">🔒 {reqText(x.req)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <p className="mb-2 text-sm font-bold text-muted">{labels.titles}</p>
        <ul className="flex flex-wrap gap-2">
          <li>
            <button
              type="button"
              onClick={() => setT("")}
              aria-pressed={t === ""}
              className={cn("rounded-full border px-3 py-1.5 text-xs font-bold", t === "" ? "border-accent bg-accent-soft" : "border-border bg-surface-2")}
            >
              {labels.noTitle}
            </button>
          </li>
          {TITLES.map((x) => {
            const open = unlockedTitles.includes(x.id);
            const c = titleColor(x.id);
            return (
              <li key={x.id}>
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => setT(x.id)}
                  aria-pressed={t === x.id}
                  title={open ? undefined : labels.locked.replace("{req}", reqText(x.req))}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-black uppercase tracking-wide transition-colors",
                    t === x.id ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : "",
                    !open && "cursor-not-allowed opacity-45",
                  )}
                  style={{ color: c, background: `${c}1f`, borderColor: `${c}55` }}
                >
                  {!open && "🔒 "}
                  {labels.titleNames[x.id]}
                  {!open && <span className="ml-1 font-semibold normal-case tracking-normal opacity-80">· {reqText(x.req)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!changed || pending}
          onClick={() =>
            start(async () => {
              const ok = await setGameCosmetics(f, t);
              setMsg(ok ? "saved" : "error");
              if (ok) router.refresh();
            })
          }
          className="h-10 rounded-lg bg-accent px-5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {labels.save}
        </button>
        {msg === "saved" && <span className="text-sm font-bold text-success">{labels.saved}</span>}
        {msg === "error" && <span className="text-sm font-semibold text-red-600 dark:text-red-300">{labels.error}</span>}
      </div>
    </div>
  );
}
