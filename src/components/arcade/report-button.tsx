"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { reportGame } from "@/lib/arcade/actions";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

const REASONS = ["not_loading", "broken", "inappropriate", "other"] as const;

type Labels = {
  button: string;
  title: string;
  not_loading: string;
  broken: string;
  inappropriate: string;
  other: string;
  note: string;
  send: string;
  cancel: string;
  thanks: string;
  error: string;
};

/** „Melden“ unter dem Spiel: Grund wählen, optional Notiz, absenden. */
export function ReportButton({ gameKey, signedIn, loginHref, labels }: { gameKey: string; signedIn: boolean; loginHref: string; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>("not_loading");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const btn = "flex h-9 items-center gap-1.5 rounded-xl bg-surface-2 px-3 text-sm font-bold transition-colors hover:bg-surface-3";
  if (!signedIn) {
    return (
      <Link href={loginHref} className={btn} title={labels.button}>
        <Icon name="warning" size={18} />
        <span className="hidden sm:inline">{labels.button}</span>
      </Link>
    );
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setState("idle");
        }}
        aria-expanded={open}
        className={btn}
      >
        <Icon name="warning" size={18} />
        <span className="hidden sm:inline">{labels.button}</span>
        <span className="sr-only sm:hidden">{labels.button}</span>
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-40 mb-2 w-72 rounded-2xl border border-border bg-surface p-3 shadow-xl sm:left-0 sm:right-auto">
          {state === "ok" ? (
            <p className="py-2 text-center text-sm font-bold text-success">{labels.thanks}</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = await reportGame(gameKey, reason, note);
                  setState(r === "ok" ? "ok" : "error");
                  if (r === "ok") window.setTimeout(() => setOpen(false), 2000);
                });
              }}
            >
              <p className="text-sm font-black">{labels.title}</p>
              <div role="radiogroup" aria-label={labels.title} className="mt-2 flex flex-col gap-1">
                {REASONS.map((r) => (
                  <label
                    key={r}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm",
                      reason === r ? "border-accent bg-accent-soft font-bold" : "border-border",
                    )}
                  >
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--color-accent)]" />
                    {labels[r]}
                  </label>
                ))}
              </div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                rows={2}
                placeholder={labels.note}
                aria-label={labels.note}
                className="mt-2 w-full resize-none rounded-lg border border-border bg-surface-2 px-2.5 py-2 text-sm outline-none focus:border-accent"
              />
              {state === "error" && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-300">{labels.error}</p>}
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => setOpen(false)} className="flex-1 rounded-lg bg-surface-2 py-2 text-sm font-bold hover:bg-surface-3">
                  {labels.cancel}
                </button>
                <button type="submit" disabled={pending} className="flex-1 rounded-lg bg-accent py-2 text-sm font-black text-white hover:bg-accent-hover disabled:opacity-60">
                  {labels.send}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
