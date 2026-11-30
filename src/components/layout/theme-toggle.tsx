"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";

export const THEME_KEY = "yg-theme";

/** Läuft vor dem ersten Zeichnen (im <head>), damit die Seite nicht kurz hell aufblitzt. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const isDark = () => document.documentElement.dataset.theme === "dark";

/** Hell/Dunkel-Schalter oben rechts. */
export function ThemeToggle({ toDark, toLight }: { toDark: string; toLight: string }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  function toggle() {
    const next = !isDark();
    if (next) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
  }
  const label = dark ? toLight : toDark;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={dark}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface transition-colors hover:border-accent"
    >
      <Icon name={dark ? "sun" : "moon"} size={22} />
    </button>
  );
}
