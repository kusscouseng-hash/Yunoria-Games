"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Teilen mit fertigem Bild: Handy → Teilen-Menü mit Bild; sonst Link teilen;
 * am PC ohne Teilen-Funktion → Bild herunterladen und Link kopieren.
 */
export function ShareButton({ imagePath, pagePath, text, labels, className, prepare }: { imagePath: string; pagePath: string; text: string; labels: { share: string; saved: string }; className?: string; prepare?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function share() {
    setBusy(true);
    const url = new URL(pagePath, window.location.origin).toString();
    try {
      if (prepare) await prepare(); // z. B. Jahresrückblick zum Teilen freigeben
      const blob = await (await fetch(imagePath)).blob();
      const file = new File([blob], "yunoria-games.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url });
      } else if (navigator.share) {
        await navigator.share({ text, url });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "yunoria-games.png";
        a.click();
        URL.revokeObjectURL(a.href);
        await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => {});
        setDone(true);
      }
    } catch {
      /* abgebrochen oder nicht erlaubt – nichts tun */
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" onClick={share} disabled={busy} className={cn("inline-flex items-center justify-center gap-2 rounded-full font-black disabled:opacity-60", className)}>
      📤 {done ? labels.saved : labels.share}
    </button>
  );
}
