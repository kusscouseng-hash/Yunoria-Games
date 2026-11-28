import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** Damit man die Seite wie eine App auf dem Startbildschirm ablegen kann. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: "Yunoria",
    description: "Free browser games with levels, ranks and guilds.",
    start_url: "/en",
    scope: "/",
    display: "standalone",
    background_color: "#14183d",
    theme_color: "#14183d",
    orientation: "any",
    categories: ["games", "entertainment"],
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
