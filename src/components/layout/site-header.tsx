import { Suspense } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { sidebarGroups } from "./sidebar";
import { LoginButton, UserNav } from "./user-nav";
import { AuthFallback } from "./auth-fallback";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "./theme-toggle";
import { SearchBox } from "./search-box";
import { CloakButton } from "./tab-cloak";
import { LanguageSelect, LanguageSwitcher } from "./language-switcher";
import { AutoHideHeader } from "./auto-hide-header";

/** Obere Leiste: Menü + Logo links, große Suche in der Mitte, Konto rechts. */
export async function SiteHeader() {
  const { locale, dict } = await getDictionary();
  const c = dict.browse;
  return (
    <AutoHideHeader className="sticky top-0 z-40 h-[var(--header-full)] border-b border-border bg-background/85 shadow-sm backdrop-blur-md">
      <div className="flex h-full items-center gap-2 px-3 sm:gap-3 sm:px-5">
        <MobileMenu
          groups={sidebarGroups(locale, dict)}
          homeHref={withLocale(locale, "/")}
          locale={locale}
          labels={{ open: dict.a11y.openMenu, close: dict.a11y.closeMenu, nav: dict.a11y.mobileNav, language: dict.a11y.language }}
          cloak={dict.engage.cloak}
        />
        <Link href={withLocale(locale, "/")} aria-label={`${siteConfig.name} – ${dict.a11y.homeLink}`} className="shrink-0">
          <Logo compact />
        </Link>

        <SearchBox
          action={withLocale(locale, "/search")}
          suggestUrl={withLocale(locale, "/search/suggest")}
          labels={{ placeholder: c.searchPlaceholder, all: c.searchAll, none: c.searchNone, categories: c.categories }}
        />

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* 🎲 Zufallsspiel – normaler Link (kein Vorladen), damit jedes Mal neu gewürfelt wird */}
          <a
            href={withLocale(locale, "/random")}
            title={dict.engage.random}
            aria-label={dict.engage.random}
            className="hidden h-11 items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-sm font-bold transition-colors hover:border-accent sm:flex"
          >
            <Icon name="random" size={22} />
            <span className="hidden lg:inline">{dict.engage.random}</span>
          </a>
          <div className="hidden md:block">
            <Suspense fallback={<LanguageSelect current={locale} label={dict.a11y.language} />}>
              <LanguageSwitcher current={locale} label={dict.a11y.language} />
            </Suspense>
          </div>
          <div className="hidden md:block">
            <CloakButton labels={dict.engage.cloak} />
          </div>
          <ThemeToggle toDark={dict.nav.darkMode} toLight={dict.nav.lightMode} />
          <Suspense fallback={<AuthFallback guest={<LoginButton locale={locale} loginLabel={dict.nav.login} />} />}>
            <UserNav locale={locale} loginLabel={dict.nav.login} accountLabel={dict.auth.userMenu} levelUpLabels={dict.engage.levelUp} dict={dict} />
          </Suspense>
        </div>
      </div>
    </AutoHideHeader>
  );
}
