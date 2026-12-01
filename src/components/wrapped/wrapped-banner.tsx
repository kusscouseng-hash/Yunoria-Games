import Link from "next/link";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getCurrentUser } from "@/lib/auth/session";

/** Im Dezember auf der Startseite: „Dein Jahresrückblick ist da!“ (nur angemeldet) */
export async function WrappedBanner({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  // Erst die Anmeldung lesen (macht die Ausgabe dynamisch), dann das Datum
  if (!(await getCurrentUser())) return null;
  const now = new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", month: "numeric", year: "numeric" }).formatToParts(new Date());
  const month = Number(now.find((p) => p.type === "month")?.value);
  const year = now.find((p) => p.type === "year")?.value ?? "";
  if (month !== 12) return null;
  const t = dict.wrapped;
  return (
    <Link
      href={withLocale(locale, "/wrapped")}
      className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-violet-600 via-pink-500 to-amber-400 p-4 text-white shadow-lg transition-transform hover:scale-[1.01] sm:p-5"
    >
      <span className="text-4xl" aria-hidden="true">🎉</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-black">{t.banner.replace("{year}", year)}</span>
        <span className="block text-sm font-semibold text-white/90">{t.bannerText}</span>
      </span>
      <span className="hidden rounded-full bg-white px-4 py-2 text-sm font-black text-violet-700 sm:block">{t.open}</span>
    </Link>
  );
}
