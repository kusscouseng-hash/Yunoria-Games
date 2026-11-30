import { NextResponse, connection } from "next/server";
import { defaultLocale, hasLocale } from "@/i18n/config";
import { allTiles } from "@/lib/catalog";

/** 🎲 Zufallsspiel: leitet bei jedem Aufruf zu einem anderen Spiel weiter. */
export async function GET(request: Request, { params }: { params: Promise<{ lang: string }> }) {
  await connection(); // nie zwischenspeichern – jedes Mal neu würfeln
  const { lang } = await params;
  const locale = hasLocale(lang) ? lang : defaultLocale;
  const { all } = await allTiles(locale);
  const tile = all[Math.floor(Math.random() * all.length)];
  const res = NextResponse.redirect(new URL(tile ? tile.href : `/${locale}`, request.url), 307);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
