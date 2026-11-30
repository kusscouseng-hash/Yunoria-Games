"use client";

import Link, { useLinkStatus } from "next/link";
import { cn } from "@/lib/cn";

type Item = { key: string; href: string; label: string };

/**
 * Woche / Monat / Gesamt. Die Ziele werden vollständig vorgeladen (prefetch),
 * damit der Wechsel sofort erscheint. Während ein Wechsel noch lädt, dreht sich ein kleiner Kreis.
 */
export function PeriodNav({ items, active, label }: { items: Item[]; active: string; label: string }) {
  return (
    <nav className="mt-6 flex flex-wrap justify-center gap-2" aria-label={label}>
      {items.map((p) => (
        <Link
          key={p.key}
          href={p.href}
          prefetch={true}
          scroll={false}
          aria-current={p.key === active ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors",
            p.key === active ? "border-accent bg-accent text-white" : "border-border bg-surface-2 text-muted hover:text-foreground",
          )}
        >
          {p.label}
          <Pending />
        </Link>
      ))}
    </nav>
  );
}

function Pending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span aria-hidden="true" className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}
