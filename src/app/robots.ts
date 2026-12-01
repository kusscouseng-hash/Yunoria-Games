import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { locales } from "@/i18n/config";

const PRIVATE = ["/admin", "/account", "/search", "/auth", "/reset-password", "/friends", "/shop", "/pass", "/wrapped"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: locales.flatMap((l) => PRIVATE.map((p) => `/${l}${p}`)) }],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
