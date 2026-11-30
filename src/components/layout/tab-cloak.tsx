"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

/**
 * Tarn-Modus: Der Browser-Tab sieht aus wie ein normales Dokument (Name + Symbol),
 * und „Schnell verstecken“ (Knopf oder zweimal Esc) legt eine schlichte Dokument-Ansicht
 * über die Seite. Die Symbole sind selbst gezeichnet – keine echten Marken-Logos.
 * Hinweis: Tastendrücke im Spiel selbst kommen hier nicht an (das Spiel läuft in einem
 * eigenen Rahmen) – dann vorher kurz neben das Spiel klicken.
 */

export type CloakKind = "doc" | "notes" | "sheet";
const KINDS: CloakKind[] = ["doc", "notes", "sheet"];
const KEY = "yg-cloak";
const CHANGE = "yg-cloak-change";
const PANIC = "yg-panic";

const svg = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`)}`;
const ICONS: Record<CloakKind, string> = {
  doc: svg('<path d="M7 2h13l6 6v20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#3b82f6"/><path d="M20 2v6h6z" fill="#93c5fd"/><path d="M10 14h12M10 18h12M10 22h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
  notes: svg('<rect x="4" y="3" width="24" height="26" rx="3" fill="#facc15"/><rect x="4" y="3" width="24" height="6" rx="3" fill="#eab308"/><path d="M9 15h14M9 19h14M9 23h9" stroke="#854d0e" stroke-width="2" stroke-linecap="round"/>'),
  sheet: svg('<path d="M7 2h13l6 6v20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#16a34a"/><path d="M20 2v6h6z" fill="#86efac"/><path d="M9 13h14v11H9zM9 18.5h14M16 13v11" stroke="#fff" stroke-width="1.8" fill="none"/>'),
};

function readKind(): CloakKind | null {
  try {
    const v = localStorage.getItem(KEY);
    return KINDS.includes(v as CloakKind) ? (v as CloakKind) : null;
  } catch {
    return null;
  }
}
function subscribe(cb: () => void) {
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", cb);
  };
}
function useKind() {
  return useSyncExternalStore(subscribe, readKind, () => null);
}
function setKind(kind: CloakKind | null) {
  try {
    if (kind) localStorage.setItem(KEY, kind);
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(CHANGE));
}
export function hideScreenNow() {
  window.dispatchEvent(new Event(PANIC));
}

type Titles = Record<CloakKind, string>;

/** Einmal im Layout: setzt Tab-Name/-Symbol und zeigt die Versteck-Ansicht. */
export function CloakController({ titles, back }: { titles: Titles; back: string }) {
  const kind = useKind();
  const [panic, setPanic] = useState(false);
  const real = useRef<{ title: string; icons: Map<HTMLLinkElement, string> }>({ title: "", icons: new Map() });
  // Beim Verstecken ohne gewählte Tarnung: als Dokument tarnen
  const active: CloakKind | null = kind ?? (panic ? "doc" : null);

  // Tab-Name und -Symbol setzen (und wieder setzen, wenn Next.js sie beim Seitenwechsel ändert)
  useEffect(() => {
    const r = real.current;
    const icons = () => [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')];
    if (!active) {
      if (r.title) document.title = r.title;
      for (const [el, href] of r.icons) el.setAttribute("href", href);
      r.icons.clear();
      return;
    }
    const want = titles[active];
    const apply = () => {
      if (document.title !== want) {
        r.title = document.title;
        document.title = want;
      }
      for (const el of icons()) {
        if (!r.icons.has(el)) r.icons.set(el, el.getAttribute("href") ?? "");
        if (el.getAttribute("href") !== ICONS[active]) el.setAttribute("href", ICONS[active]);
      }
    };
    apply();
    const obs = new MutationObserver(apply);
    obs.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href"] });
    return () => obs.disconnect();
  }, [active, titles]);

  // Zweimal Esc (innerhalb einer halben Sekunde) → verstecken; Esc in der Ansicht → zurück
  useEffect(() => {
    let last = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (panic) {
        setPanic(false);
        return;
      }
      const now = Date.now();
      if (now - last < 500) setPanic(true);
      last = now;
    };
    const onPanic = () => setPanic(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(PANIC, onPanic);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PANIC, onPanic);
    };
  }, [panic]);

  if (!panic) return null;
  return <FakeDocument title={titles[active ?? "doc"]} back={back} onClose={() => setPanic(false)} />;
}

/** Schlichte Dokument-Ansicht (graue Leiste, weißes Blatt mit Platzhalter-Zeilen). */
function FakeDocument({ title, back, onClose }: { title: string; back: string; onClose: () => void }) {
  const widths = [96, 88, 92, 70, 0, 94, 90, 85, 60, 0, 91, 87, 93, 78];
  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-[#f1f3f4] text-[#202124]" onDoubleClick={onClose} role="dialog" aria-label={title}>
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#dadce0] bg-white px-4">
        <span className="h-7 w-5 rounded-sm bg-[#3b82f6]" aria-hidden="true" />
        <span className="text-[17px]">{title}</span>
      </div>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[#dadce0] bg-[#f8f9fa] px-4" aria-hidden="true">
        {[24, 24, 60, 24, 24, 24, 40, 24].map((w, i) => (
          <span key={i} className="h-4 rounded bg-[#e2e5e9]" style={{ width: w }} />
        ))}
      </div>
      <div className="flex-1 overflow-hidden px-4 py-8">
        <div className="mx-auto h-full max-w-[816px] bg-white px-16 py-14 shadow-sm" aria-hidden="true">
          <div className="mb-6 h-5 w-1/3 rounded bg-[#dfe1e5]" />
          {widths.map((w, i) => (w ? <div key={i} className="mb-3 h-2.5 rounded bg-[#eceef1]" style={{ width: `${w}%` }} /> : <div key={i} className="h-5" />))}
        </div>
      </div>
      <p className="pb-2 text-center text-[11px] text-[#9aa0a6]">{back}</p>
    </div>
  );
}

type MenuLabels = {
  button: string;
  title: string;
  desc: string;
  off: string;
  doc: string;
  notes: string;
  sheet: string;
  panic: string;
  panicHint: string;
};

/** Auswahl: Aus / Dokument / Notizen / Tabelle + „Jetzt verstecken“. */
export function CloakOptions({ labels, onDone }: { labels: MenuLabels; onDone?: () => void }) {
  const kind = useKind();
  const opts: { k: CloakKind | null; label: string }[] = [
    { k: null, label: labels.off },
    { k: "doc", label: labels.doc },
    { k: "notes", label: labels.notes },
    { k: "sheet", label: labels.sheet },
  ];
  return (
    <div>
      <p className="text-sm font-black">{labels.title}</p>
      <p className="mt-0.5 text-xs text-muted">{labels.desc}</p>
      <div role="radiogroup" aria-label={labels.title} className="mt-2.5 grid grid-cols-2 gap-1.5">
        {opts.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={kind === o.k}
            onClick={() => setKind(o.k)}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition-colors",
              kind === o.k ? "border-accent bg-accent-soft" : "border-border bg-surface-2 hover:border-border-strong",
            )}
          >
            {o.k ? (
              // eslint-disable-next-line @next/next/no-img-element -- kleines eigenes SVG
              <img src={ICONS[o.k]} alt="" width={16} height={16} />
            ) : (
              <span className="h-4 w-4 rounded-full border-2 border-subtle" aria-hidden="true" />
            )}
            {o.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          onDone?.();
          hideScreenNow();
        }}
        className="mt-2.5 w-full rounded-lg bg-accent px-3 py-2 text-xs font-black text-white hover:bg-accent-hover"
      >
        {labels.panic}
      </button>
      <p className="mt-1.5 text-center text-[11px] text-subtle">{labels.panicHint}</p>
    </div>
  );
}

/** Runder Knopf oben rechts mit kleinem Menü. */
export function CloakButton({ labels }: { labels: MenuLabels }) {
  const [open, setOpen] = useState(false);
  const kind = useKind();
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
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={labels.button}
        title={labels.button}
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-full border bg-surface transition-colors hover:border-accent",
          kind ? "border-accent ring-2 ring-accent/30" : "border-border",
        )}
      >
        <Icon name="ninja" size={24} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-border bg-surface p-3 shadow-xl">
          <CloakOptions labels={labels} onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
