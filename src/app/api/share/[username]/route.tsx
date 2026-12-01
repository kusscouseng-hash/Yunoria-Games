import { ImageResponse } from "next/og";
import { createPublicClient } from "@/lib/supabase/public";
import { levelFromXp } from "@/lib/levels";
import { gameRankForLevel, isGameRankSystem } from "@/lib/game-ranks";
import { AVATAR_BUILDER, parseAvatar, BANNERS, SHARE_LEVELS } from "@/lib/shop";
import { GameAvatar } from "@/components/shop/game-avatar";


const AVATAR_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/`;
// Satori kann nur einfache Farbverläufe → erster Verlauf jedes Hintergrunds, sonst Standard
const plainGradient = (id: string | null | undefined) => {
  const g = id && BANNERS[id];
  const m = g ? g.match(/linear-gradient\([^)]*\)(?!.*linear-gradient)/) : null;
  return m ? m[0] : "linear-gradient(135deg, #6c47ff, #ec4899 55%, #f59e0b)";
};

/**
 * Teilen-Bild (1200×630): Profil mit Avatar, Level und Rang.
 * ?level=N (nur 10/20/30/50/100 und nur, wenn wirklich erreicht) → „Level N erreicht!“
 * Zeigt nur Öffentliches: Benutzername, Avatar/Profilbild, Level, Rang.
 */
export async function GET(request: Request, ctx: { params: Promise<{ username: string }> }) {
  const { username } = await ctx.params;
  const name = decodeURIComponent(username);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return new Response("Not found", { status: 404 });
  const supabase = createPublicClient();
  const { data: p } = await supabase.from("profiles").select("id, username, avatar_url").eq("username", name).maybeSingle();
  if (!p) return new Response("Not found", { status: 404 });
  const { data: g } = await supabase.from("game_profiles").select("*").eq("user_id", p.id).maybeSingle();

  const lvl = levelFromXp(g?.xp ?? 0).level;
  const system = g && isGameRankSystem(g.rank_system) ? g.rank_system : "league";
  const rank = gameRankForLevel(system, lvl).current.name;
  const asked = Number(new URL(request.url).searchParams.get("level"));
  const milestone = (SHARE_LEVELS as readonly number[]).includes(asked) && asked <= lvl ? asked : null;
  const avatar = AVATAR_BUILDER ? parseAvatar(g?.avatar) : null;
  const photo = p.avatar_url && p.avatar_url.startsWith(AVATAR_PREFIX) ? p.avatar_url : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: plainGradient(g?.banner), padding: 48, fontFamily: "sans-serif" }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 56, background: "rgba(255,255,255,0.92)", borderRadius: 48, padding: "48px 64px" }}>
          <div style={{ display: "flex", width: 300, height: 300, borderRadius: 150, overflow: "hidden", border: "10px solid #facc15", background: "#e5e7eb", alignItems: "center", justifyContent: "center" }}>
            {avatar ? (
              <GameAvatar cfg={avatar} size={280} />
            ) : photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- Satori braucht <img>
              <img src={photo} width={280} height={280} alt="" style={{ objectFit: "cover" }} />
            ) : (
              <div style={{ fontSize: 140, fontWeight: 900, color: "#6b7280" }}>{p.username.slice(0, 1).toUpperCase()}</div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            {milestone ? (
              <div style={{ fontSize: 40, fontWeight: 900, color: "#ec4899", textTransform: "uppercase" }}>Level-Up!</div>
            ) : null}
            <div style={{ fontSize: 72, fontWeight: 900, color: "#111827", lineHeight: 1.05 }}>{p.username}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 24 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 150, height: 150, borderRadius: 75, background: "linear-gradient(135deg, #fde047, #f59e0b, #f97316)", color: "white", fontSize: 72, fontWeight: 900 }}>
                {milestone ?? lvl}
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 34, color: "#6b7280", fontWeight: 700 }}>Level</div>
                <div style={{ fontSize: 40, color: "#6c47ff", fontWeight: 900 }}>{rank}</div>
              </div>
            </div>
            <div style={{ marginTop: 36, fontSize: 30, fontWeight: 900, color: "#111827" }}>🎮 Yunoria Games</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=600, s-maxage=600" } },
  );
}
