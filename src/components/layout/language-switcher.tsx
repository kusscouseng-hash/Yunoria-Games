"use client";

import { usePathname, useRouter } from "next/navigation";
import { LOCALE_COOKIE, localeNames, locales, switchLocaleInPath, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";

/** Merkt sich die gewählte Sprache für ein Jahr (gilt dann auch beim nächsten Besuch). */
function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

type Props = { current: Locale; label: string; className?: string; wide?: boolean };

/** Sprachauswahl mit Weltkugel – bleibt auf derselben Seite, nur die Sprache wechselt. */
export function LanguageSwitcher(props: Props) {
  const pathname = usePathname();
  return <LanguageSelect {...props} pathname={pathname} />;
}

/** Ohne bekannten Pfad (beim Vorrendern) führt die Auswahl zur Startseite der Sprache. */
export function LanguageSelect({ current, label, className, wide, pathname }: Props & { pathname?: string }) {
  const router = useRouter();
  return (
    <label
      className={cn(
        "relative flex h-11 items-center gap-1.5 rounded-full border border-border bg-surface pl-3 pr-2 text-sm font-bold transition-colors focus-within:border-accent hover:border-accent",
        wide && "w-full justify-between",
        className,
      )}
      title={label}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-accent">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
      </svg>
      <span aria-hidden="true" className={cn("pr-4", !wide && "uppercase")}>{wide ? localeNames[current] : current}</span>
      <select
        aria-label={label}
        value={current}
        onChange={(e) => {
          const next = e.target.value as Locale;
          rememberLocale(next);
          router.push(pathname ? switchLocaleInPath(pathname, next) : `/${next}`);
        }}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
      >
        {locales.map((l) => (
          <option key={l} value={l} lang={l}>
            {localeNames[l]}
          </option>
        ))}
      </select>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className="pointer-events-none absolute right-2.5 text-subtle">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </label>
  );
}
