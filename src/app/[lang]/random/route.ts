import { NextResponse, connection } from "next/server";
import { allTiles } from "@/lib/catalog";

/** 🎲 Zufallsspiel: leitet bei jedem Aufruf zu einem anderen Spiel weiter. */
export async function GET(request: Request) {
  await connection(); // nie zwischenspeichern – jedes Mal neu würfeln
  const { all } = await allTiles("en");
  const tile = all[Math.floor(Math.random() * all.length)];
  const res = NextResponse.redirect(new URL(tile ? tile.href : "/en", request.url), 307);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
