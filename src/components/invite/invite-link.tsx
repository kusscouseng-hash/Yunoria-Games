"use client";

import { useEffect, useState } from "react";

/** Einladungslink mit Kopieren-Knopf (Adresse der aktuellen Seite, funktioniert lokal und online) */
export function InviteLink({ path, labels }: { path: string; labels: { copy: string; copied: string } }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Adresse erst im Browser bekannt
  useEffect(() => setUrl(window.location.origin + path), [path]);
  return (
    <div className="flex gap-2">
      <input readOnly value={url} aria-label={labels.copy} onFocus={(e) => e.currentTarget.select()} className="h-11 min-w-0 flex-1 rounded-full border border-border bg-surface-2 px-4 text-sm" />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* Zwischenablage gesperrt – Feld ist markierbar */
          }
        }}
        className="h-11 shrink-0 rounded-full bg-accent px-5 text-sm font-black text-white hover:bg-accent-hover"
      >
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  );
}
