import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/en/admin", "/en/account", "/en/search", "/en/auth", "/en/reset-password"] }],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
