import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { languageAlternates, locales } from "@/i18n/config";
import { COLLECTIONS, SITE_CATEGORIES, allTiles } from "@/lib/catalog";

/**
 * Sitemap für Google & Co.: Startseite, Kategorien und alle Spielseiten – in jeder Sprache.
 * Haupt- und Kategorieseiten nennen zusätzlich ihre anderen Sprachfassungen (hreflang);
 * Spielseiten tun das in ihren eigenen Metadaten (hält die Sitemap klein).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const { arcade } = await allTiles("en");
  const now = new Date();
  const abs = (langs: Record<string, string>) => Object.fromEntries(Object.entries(langs).map(([k, v]) => [k, `${base}${v}`]));
  const out: MetadataRoute.Sitemap = [];
  for (const l of locales) {
    out.push({ url: `${base}/${l}`, lastModified: now, changeFrequency: "daily", priority: 1, alternates: { languages: abs(languageAlternates("/")) } });
    for (const c of [...COLLECTIONS, ...SITE_CATEGORIES]) {
      out.push({ url: `${base}/${l}/c/${c}`, lastModified: now, changeFrequency: "daily", priority: 0.8, alternates: { languages: abs(languageAlternates(`/c/${c}`)) } });
    }
    for (const t of arcade) {
      out.push({
        url: `${base}${t.href.replace(/^\/en\//, `/${l}/`)}`,
        lastModified: t.kind === "arcade" && t.published ? new Date(t.published) : now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
    out.push({ url: `${base}/${l}/leaderboard`, changeFrequency: "daily", priority: 0.4 });
    out.push({ url: `${base}/${l}/guilds`, changeFrequency: "daily", priority: 0.4 });
  }
  return out;
}
