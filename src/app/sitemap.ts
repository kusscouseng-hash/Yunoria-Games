import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { COLLECTIONS, SITE_CATEGORIES, allTiles } from "@/lib/catalog";

/** Sitemap für Google & Co.: Startseite, Kategorien und alle Spielseiten (nur Englisch). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const { arcade } = await allTiles("en");
  const now = new Date();
  return [
    { url: `${base}/en`, lastModified: now, changeFrequency: "daily", priority: 1 },
    ...[...COLLECTIONS, ...SITE_CATEGORIES].map((c) => ({
      url: `${base}/en/c/${c}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...arcade.map((t) => ({
      url: `${base}${t.href}`,
      lastModified: t.kind === "arcade" && t.published ? new Date(t.published) : now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    { url: `${base}/en/leaderboard`, changeFrequency: "daily", priority: 0.4 },
    { url: `${base}/en/guilds`, changeFrequency: "daily", priority: 0.4 },
  ];
}
