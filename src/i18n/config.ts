/**
 * Sprach-Einstellungen.
 * Die Seite gibt es in 5 Sprachen; die Spiele selbst bleiben in ihrer Originalsprache (meist Englisch).
 * Ohne Sprache in der Adresse wählt src/proxy.ts: gespeicherte Wahl (Cookie) → Browser-Sprache → Englisch.
 * Neue Sprache: hier eintragen + Wörterbuch in ./dictionaries anlegen + in get-dictionary.ts laden.
 */
/** Alle Sprachen, für die es Wörterbücher gibt */
export type Locale = "en" | "es" | "pt" | "fr" | "de";
/** Sprachen, die auf der Seite tatsächlich angeboten werden */
export const locales: readonly Locale[] = ["en", "es", "pt", "fr", "de"];

export const defaultLocale: Locale = "en";

/** Cookie, in dem die vom Nutzer gewählte Sprache gespeichert wird. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const localeNames: Record<Locale, string> = {
  en: "English",
  es: "Español",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
};

/** Text aus einem Objekt mit Sprachen holen; fehlt die Sprache, wird Englisch genommen. */
export function tr<T>(texts: { en: T } & Partial<Record<Locale, T>>, locale: Locale): T {
  return texts[locale] ?? texts.en;
}

/** Sprach-Kennung für Zahlen und Datumsangaben (Intl). */
const INTL: Record<string, string> = { en: "en-US", de: "de-DE", es: "es-ES", pt: "pt-BR", fr: "fr-FR" };
export function intlLocale(locale: string): string {
  return INTL[locale] ?? "en-US";
}

export function hasLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Baut einen Link mit Sprachpräfix: withLocale("de", "/catalog") → "/de/catalog". */
export function withLocale(locale: Locale, path: string): string {
  if (path === "/") return `/${locale}`;
  return `/${locale}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Links auf dieselbe Seite in allen Sprachen (für Google: hreflang). path ohne Sprache, z. B. "/c/puzzle". */
export function languageAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of locales) out[l] = withLocale(l, path || "/");
  out["x-default"] = withLocale(defaultLocale, path || "/");
  return out;
}

/** Ersetzt die Sprache in einem bestehenden Pfad: "/en/catalog" → "/de/catalog". */
export function switchLocaleInPath(pathname: string, locale: Locale): string {
  const parts = pathname.split("/");
  if (parts[1] && hasLocale(parts[1])) {
    parts[1] = locale;
    return parts.join("/") || `/${locale}`;
  }
  return withLocale(locale, pathname);
}

/**
 * Wählt die beste Sprache aus dem Accept-Language-Header des Browsers.
 * Beispiel: "de-DE,de;q=0.9,en;q=0.8" → "de".
 */
export function matchLocale(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return defaultLocale;
  const preferred = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { base: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .filter((entry) => entry.base && !Number.isNaN(entry.q))
    .sort((a, b) => b.q - a.q);
  for (const { base } of preferred) {
    if (hasLocale(base)) return base;
  }
  return defaultLocale;
}
