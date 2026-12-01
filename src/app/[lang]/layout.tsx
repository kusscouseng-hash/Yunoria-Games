import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteConfig } from "@/config/site";
import { locales, languageAlternates } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Sidebar } from "@/components/layout/sidebar";
import "../globals.css";
import { THEME_SCRIPT } from "@/components/layout/theme-toggle";
import { CloakController } from "@/components/layout/tab-cloak";
import { ServiceWorkerRegister } from "@/components/layout/sw-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Jede Sprache wird beim Build als eigene statische Version erzeugt. */
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale, dict } = await getDictionary();
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: `${siteConfig.name} – ${dict.meta.tagline}`, template: `%s · ${siteConfig.name}` },
    description: dict.meta.description,
    applicationName: siteConfig.name,
    alternates: { canonical: `/${locale}`, languages: languageAlternates("/") },
    openGraph: { locale, siteName: siteConfig.name, type: "website", images: [{ url: "/icon.png", width: 512, height: 512 }] },
    twitter: { card: "summary" },
    appleWebApp: { capable: true, title: siteConfig.name, statusBarStyle: "black-translucent" },
  };
}

export const viewport: Viewport = {
  themeColor: "#dcefff",
  colorScheme: "light dark",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { locale, dict } = await getDictionary();
  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2"
        >
          {dict.a11y.skipToContent}
        </a>
        <CloakController
          titles={{ doc: dict.engage.cloak.docTitle, notes: dict.engage.cloak.notesTitle, sheet: dict.engage.cloak.sheetTitle }}
          back={dict.engage.cloak.back}
        />
        <ServiceWorkerRegister />
        <SiteHeader />
        <div className="flex flex-1">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <main id="content" className="flex flex-1 flex-col">
              {children}
            </main>
            <SiteFooter />
          </div>
        </div>
      </body>
    </html>
  );
}
