"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";

type Item = { title: string; href: string; category: string; image: string | null };
type Labels = { placeholder: string; all: string; none: string; categories: Record<string, string> };

/**
 * Suchfeld oben mit Vorschlägen beim Tippen (Bild + Name).
 * Pfeiltasten wählen, Enter öffnet, Esc schließt. Ohne JavaScript funktioniert es als normales Formular.
 */
export function SearchBox({ action, suggestUrl, labels }: { action: string; suggestUrl: string; labels: Labels }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [loadedFor, setLoadedFor] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const cache = useRef(new Map<string, Item[]>());
  const term = q.trim();

  // Vorschläge laden (kurz warten, bis man aufhört zu tippen)
  useEffect(() => {
    if (term.length < 2) return;
    const hit = cache.current.get(term.toLowerCase());
    const ctrl = new AbortController();
    const timer = setTimeout(
      async () => {
        let list = hit;
        if (!list) {
          try {
            const res = await fetch(`${suggestUrl}?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
            list = ((await res.json()) as { items: Item[] }).items ?? [];
            cache.current.set(term.toLowerCase(), list);
          } catch {
            return;
          }
        }
        setItems(list);
        setLoadedFor(term);
        setActive(-1);
      },
      hit ? 0 : 150,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [term, suggestUrl]);

  const show = open && term.length >= 2 && loadedFor === term;
  // letzter Eintrag: „Alle Ergebnisse anzeigen“
  const count = items.length + 1;
  const allHref = `${action}?q=${encodeURIComponent(term)}`;

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!show) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % count);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? count - 1 : a - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      go(active < items.length ? items[active].href : allHref);
    }
  }

  return (
    <form action={action} role="search" className="relative mx-auto flex min-w-0 max-w-xl flex-1" onSubmit={() => setOpen(false)}>
      <label className="relative flex w-full items-center">
        <span className="sr-only">{labels.placeholder}</span>
        <svg className="pointer-events-none absolute left-3.5 text-subtle" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          name="q"
          required
          minLength={2}
          maxLength={60}
          autoComplete="off"
          placeholder={labels.placeholder}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKey}
          role="combobox"
          aria-expanded={show}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
          className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-[15px] outline-none transition-colors placeholder:text-subtle focus:border-accent"
        />
      </label>

      {show && (
        <ul
          id={listId}
          role="listbox"
          // Handy: volle Breite unter der Kopfleiste; größer: direkt unter dem Feld
          className="fixed left-2 right-2 top-[calc(var(--header-full)-0.25rem)] z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 shadow-xl sm:absolute sm:left-0 sm:right-0 sm:top-full sm:mt-2"
          // Klicks in der Liste sollen das Feld nicht verlassen (sonst schließt sie vor dem Klick)
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.length === 0 && <li className="px-3 py-2.5 text-sm text-muted">{labels.none}</li>}
          {items.map((it, i) => (
            <li
              key={it.href}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={active === i}
              onClick={() => go(it.href)}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5", active === i && "bg-surface-2")}
            >
              {it.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- Vorschaubilder der Partner
                <img src={it.image} alt="" width={44} height={44} loading="lazy" className="h-11 w-11 shrink-0 rounded-lg bg-surface-3 object-cover" />
              ) : (
                <span className="h-11 w-11 shrink-0 rounded-lg bg-surface-3" />
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{it.title}</span>
                <span className="block truncate text-xs text-subtle">{labels.categories[it.category] ?? it.category}</span>
              </span>
            </li>
          ))}
          <li
            id={`${listId}-${items.length}`}
            role="option"
            aria-selected={active === items.length}
            onClick={() => go(allHref)}
            onMouseEnter={() => setActive(items.length)}
            className={cn("mt-1 cursor-pointer truncate rounded-xl border-t border-border px-3 py-2.5 text-sm font-bold text-accent-hover", active === items.length && "bg-surface-2")}
          >
            {labels.all.replace("{q}", term)}
          </li>
        </ul>
      )}
    </form>
  );
}
