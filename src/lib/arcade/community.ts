import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { ArcadeCategory, ArcadeGame } from "./types";

/** Freigegebene Community-Spiele (Migration G13). Neu laden nach Freigabe: updateTag(COMMUNITY_TAG). */
export const COMMUNITY_TAG = "community-games";

export async function getCommunityCatalog(): Promise<ArcadeGame[]> {
  "use cache";
  cacheTag(COMMUNITY_TAG);
  cacheLife("hours");
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("community_games")
      .select("slug, title, description, category, embed_url, cover_url, portrait, reviewed_at, owner_id")
      .eq("status", "approved")
      .order("reviewed_at", { ascending: false })
      .limit(500);
    if (error || !data?.length) return [];
    const { data: owners } = await supabase.from("profiles").select("id, username").in("id", [...new Set(data.map((d) => d.owner_id))]);
    const names = new Map((owners ?? []).map((o) => [o.id, o.username]));
    return data.map((d) => ({
      source: "cm" as const,
      id: `cm-${d.slug}`,
      title: d.title,
      description: d.description,
      category: d.category as ArcadeCategory,
      width: d.portrait ? 720 : 1280,
      height: d.portrait ? 1280 : 720,
      banner: d.cover_url,
      icon: d.cover_url,
      published: Date.parse(d.reviewed_at ?? "") || 0,
      embed: d.embed_url,
      creator: names.get(d.owner_id) ?? undefined,
    }));
  } catch {
    return [];
  }
}

/** Erlaubte Plattformen für Community-Spiele (gleich wie in Migration G13) */
export const COMMUNITY_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(itch\.io|itch\.zone|github\.io|netlify\.app|vercel\.app|pages\.dev)(\/[^\s<>"']*)?$/;

/** Name und Datenschutz-Link der Plattform, auf der ein Community-Spiel liegt */
export function communityHost(url: string): { name: string; privacyUrl: string } {
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();
  if (/itch\.(io|zone)$/.test(host)) return { name: "itch.io", privacyUrl: "https://itch.io/docs/legal/privacy-policy" };
  if (host.endsWith("github.io")) return { name: "GitHub Pages", privacyUrl: "https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" };
  if (host.endsWith("netlify.app")) return { name: "Netlify", privacyUrl: "https://www.netlify.com/privacy/" };
  if (host.endsWith("vercel.app")) return { name: "Vercel", privacyUrl: "https://vercel.com/legal/privacy-policy" };
  if (host.endsWith("pages.dev")) return { name: "Cloudflare Pages", privacyUrl: "https://www.cloudflare.com/privacypolicy/" };
  return { name: host || "Community", privacyUrl: "" };
}
