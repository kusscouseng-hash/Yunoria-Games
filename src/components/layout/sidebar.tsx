import { Suspense } from "react";
import { siteConfig } from "@/config/site";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { CATEGORY_ICON, CATEGORY_TINT, COLLECTIONS, SITE_CATEGORIES } from "@/lib/catalog";
import { SidebarList, SidebarNav, type SidebarGroup } from "./sidebar-nav";

export function sidebarGroups(locale: Locale, dict: Dictionary): SidebarGroup[] {
  const c = dict.browse;
  return [
    {
      items: [
        { href: withLocale(locale, "/"), label: dict.nav.home, icon: "home", tint: "#7b5cff" },
        { href: withLocale(locale, "/random"), label: dict.engage.random, icon: "random", tint: "#22d3ee", external: true },
        ...COLLECTIONS.map((k) => ({ href: withLocale(locale, `/c/${k}`), label: c.collections[k], icon: CATEGORY_ICON[k], tint: CATEGORY_TINT[k] })),
      ],
    },
    {
      items: [
        { href: withLocale(locale, "/leaderboard"), label: dict.nav.leaderboard, icon: "trophy", tint: "#fbbf24" },
        { href: withLocale(locale, "/guilds"), label: dict.nav.guilds, icon: "shield", tint: "#60a5fa" },
        { href: withLocale(locale, "/friends"), label: dict.friends.nav, icon: "friends", tint: "#38bdf8" },
        { href: withLocale(locale, "/shop"), label: dict.shop.nav, icon: "gem", tint: "#f59e0b" },
        { href: withLocale(locale, "/pass"), label: dict.pass.nav, icon: "star", tint: "#a78bfa" },
      ],
    },
    {
      title: c.categoriesTitle,
      items: SITE_CATEGORIES.map((k) => ({ href: withLocale(locale, `/c/${k}`), label: c.categories[k], icon: CATEGORY_ICON[k], tint: CATEGORY_TINT[k] })),
    },
    {
      items: [
        { href: withLocale(locale, "/submit"), label: dict.submitGame.nav, icon: "pencil", tint: "#34d399" },
        { href: siteConfig.sisterSite.url, label: siteConfig.sisterSite.name, icon: "books", tint: "#f87171", external: true },
      ],
    },
  ];
}

/** Seitenleiste ab Laptop-Breite: schmal mit Symbolen, klappt beim Drüberfahren sanft auf; der Menü-Knopf oben links blendet sie ganz aus/ein. Auf Handys steckt sie im Menü. */
export async function Sidebar() {
  const { locale, dict } = await getDictionary();
  const groups = sidebarGroups(locale, dict);
  const home = withLocale(locale, "/");
  return (
    <aside className="side-rail hidden shrink-0 lg:block">
      <div className="side-panel fixed bottom-0 left-0 top-[var(--header-h)] z-30 overflow-y-auto overflow-x-hidden border-r border-border bg-background px-2 py-4">
        <nav aria-label={dict.a11y.mainNav}>
          <Suspense fallback={<SidebarList groups={groups} homeHref={home} rail />}>
            <SidebarNav groups={groups} homeHref={home} rail />
          </Suspense>
        </nav>
      </div>
    </aside>
  );
}
