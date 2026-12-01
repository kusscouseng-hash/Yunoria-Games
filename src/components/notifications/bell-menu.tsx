"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { markNotificationsSeen } from "@/lib/notifications-actions";
import { cn } from "@/lib/cn";

export type Notice = { kind: string; text: string; href: string; emoji: string; todo: boolean; fresh: boolean };

/** Glocke mit Zähler; beim Öffnen gelten Infos als gelesen (Aufgaben bleiben, bis man sie erledigt) */
export function BellMenu({ unread, items, labels }: { unread: number; items: Notice[]; labels: { title: string; empty: string; open: string } }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(unread);
  const [pos, setPos] = useState({ top: 64, right: 12 });
  const btn = useRef<HTMLButtonElement>(null);
  const todo = items.filter((i) => i.todo).length;

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  function toggle() {
    const r = btn.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
    if (!open) {
      setCount(todo); // gelesene Infos fallen weg, offene Aufgaben zählen weiter
      void markNotificationsSeen();
    }
    setOpen(!open);
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={toggle}
        aria-label={`${labels.open}${count > 0 ? ` (${count})` : ""}`}
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-xl transition-colors hover:bg-surface-2"
        data-testid="bell"
      >
        <span aria-hidden="true">🔔</span>
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-black text-white ring-2 ring-background">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[160]" onClick={() => setOpen(false)}>
            <div
              role="dialog"
              aria-label={labels.title}
              onClick={(e) => e.stopPropagation()}
              className="fixed w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
              style={{ top: pos.top, right: pos.right }}
            >
              <p className="border-b border-border px-4 py-3 text-sm font-black">{labels.title}</p>
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted">✨ {labels.empty}</p>
              ) : (
                <ul className="max-h-[70vh] overflow-y-auto">
                  {items.map((n, i) => (
                    <li key={`${n.kind}-${i}`}>
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className={cn("flex items-start gap-3 border-b border-border/60 px-4 py-3 text-sm last:border-b-0 hover:bg-surface-2", (n.todo || n.fresh) && "bg-accent-soft/50")}
                      >
                        <span className="text-xl leading-none" aria-hidden="true">
                          {n.emoji}
                        </span>
                        <span className={cn("flex-1", (n.todo || n.fresh) && "font-bold")}>{n.text}</span>
                        {(n.todo || n.fresh) && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
