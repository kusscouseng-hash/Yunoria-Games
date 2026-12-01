import { ImageResponse } from "next/og";
import { createPublicClient } from "@/lib/supabase/public";
import { levelFromXp } from "@/lib/levels";
import { findArcadeGame } from "@/lib/arcade/sources";

type Shared = { minutes: number; days: number; games_count: number; top_game: string | null; better_than: number; champion_weeks: number; total_xp: number; streak_best: number };

/**
 * Teilen-Bild für den Jahresrückblick (1200×630). Nur wenn die Person ihren Rückblick
 * selbst zum Teilen freigegeben hat – sonst 404. Zahlen bewusst ohne Sprache (für alle verständlich).
 */
export async function GET(request: Request, ctx: { params: Promise<{ username: string }> }) {
  const { username } = await ctx.params;
  const name = decodeURIComponent(username);
  const year = Number(new URL(request.url).searchParams.get("year"));
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name) || !Number.isInteger(year) || year < 2026 || year > 2100) return new Response("Not found", { status: 404 });
  const { data, error } = await createPublicClient().rpc("year_review_shared", { p_username: name, p_year: year });
  if (error || !data) return new Response("Not found", { status: 404 });
  const d = data as Shared;
  const top = d.top_game ? await findArcadeGame(d.top_game).catch(() => null) : null;
  const box = (v: string, l: string, bg: string) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, background: bg, borderRadius: 28, padding: "22px 26px", color: "white" }}>
      <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1 }}>{v}</div>
      <div style={{ fontSize: 26, marginTop: 8, opacity: 0.9 }}>{l}</div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(135deg, #7c3aed, #ec4899 55%, #f59e0b)", padding: 48, fontFamily: "sans-serif", color: "white" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ fontSize: 60, fontWeight: 900 }}>
            {name} · {year}
          </div>
          <div style={{ fontSize: 32, fontWeight: 900 }}>🎮 Yunoria Games</div>
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 36 }}>
          {box(String(d.minutes), "⏱️ min", "rgba(0,0,0,0.25)")}
          {box(String(d.days), "📅 days / Tage", "rgba(0,0,0,0.25)")}
          {box(`Lv. ${levelFromXp(d.total_xp).level}`, "⭐ level", "rgba(0,0,0,0.25)")}
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 20 }}>
          {box(String(d.games_count), "🕹️ games / Spiele", "rgba(255,255,255,0.18)")}
          {box(`${d.better_than}%`, "🏅 top", "rgba(255,255,255,0.18)")}
          {box(String(d.streak_best), "🔥 streak", "rgba(255,255,255,0.18)")}
        </div>
        {top ? <div style={{ marginTop: 28, fontSize: 32, fontWeight: 700 }}>❤️ {top.title}</div> : null}
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } },
  );
}
