import { NextResponse } from "next/server";
import { hasLocale } from "@/i18n/config";
import { allTiles, rankSearch } from "@/lib/catalog";

/** Vorschläge fürs Suchfeld: höchstens 8 Spiele mit Bild (für die Liste unter dem Feld). */
export async function GET(request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 60);
  if (!hasLocale(lang) || q.trim().length < 2) return NextResponse.json({ items: [] });
  const { all } = await allTiles(lang);
  // Gleiches Spiel bei mehreren Partnern → nur einmal vorschlagen
  const seen = new Set<string>();
  const items = rankSearch(all, q)
    .filter((t) => {
      const k = t.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 8)
    .map((t) => ({ title: t.title, href: t.href, category: t.category, image: t.kind === "arcade" ? t.icon : null }));
  const res = NextResponse.json({ items });
  res.headers.set("Cache-Control", "public, max-age=60, s-maxage=300");
  return res;
}
