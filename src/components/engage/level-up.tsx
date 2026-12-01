"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { levelFromXp } from "@/lib/levels";
import { gameRankForLevel, type GameRankSystemId } from "@/lib/game-ranks";
import { SHARE_LEVELS } from "@/lib/shop";
import { withLocale, type Locale } from "@/i18n/config";
import { ShareButton } from "@/components/shop/share-button";

const EVENT = "yg-xp";

/** Neue Gesamt-XP melden (z. B. nach einer Spielminute), damit ein Level-Up sofort erscheint. */
export function announceXp(totalXp: number) {
  window.dispatchEvent(new CustomEvent<number>(EVENT, { detail: totalXp }));
}

type Labels = { title: string; text: string; newRank: string; ok: string; share: string; shareText: string; shareSaved: string };

const SEEN = "yg-level-seen";
function subscribeSeen(cb: () => void) {
  window.addEventListener(SEEN, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(SEEN, cb);
    window.removeEventListener("storage", cb);
  };
}

/**
 * Merkt sich das zuletzt gesehene Level (pro Konto, im Browser). Steigt es,
 * erscheint ein Fenster mit Konfetti – beim ersten Besuch nur merken, nicht feiern.
 */
export function LevelUpWatcher({ userId, username, locale, xp, system, labels }: { userId: string; username: string; locale: Locale; xp: number; system: GameRankSystemId; labels: Labels }) {
  const key = `yg-level-${userId}`;
  const [eventXp, setEventXp] = useState(0);
  const level = levelFromXp(Math.max(xp, eventXp)).level;
  const seen = useSyncExternalStore(
    subscribeSeen,
    () => {
      try {
        return Number(localStorage.getItem(key)) || 0;
      } catch {
        return -1; // kein Speicher → nie feiern
      }
    },
    () => -1,
  );

  // Neue XP vom Spiel (Ereignis) – Server-XP kommen über die Props (router.refresh)
  useEffect(() => {
    const on = (e: Event) => setEventXp((v) => Math.max(v, Number((e as CustomEvent<number>).detail) || 0));
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  const remember = (lv: number) => {
    try {
      localStorage.setItem(key, String(lv));
      window.dispatchEvent(new Event(SEEN));
    } catch {}
  };
  // Erster Besuch: aktuelles Level nur merken
  useEffect(() => {
    if (seen === 0) remember(level);
  });

  if (seen <= 0 || level <= seen) return null;
  const before = gameRankForLevel(system, seen).current.name;
  const after = gameRankForLevel(system, level).current.name;
  // Direkt an <body> hängen: Die Kopfleiste (bewegt sich beim Scrollen) würde das Fenster sonst mitnehmen
  return createPortal(<LevelUpDialog level={level} rank={after !== before ? after : null} username={username} locale={locale} labels={labels} onClose={() => remember(level)} />, document.body);
}

function LevelUpDialog({ level, rank, username, locale, labels, onClose }: { level: number; rank: string | null; username: string; locale: Locale; labels: Labels; onClose: () => void }) {
  // Teilen nur bei besonderen Leveln (nicht bei jedem Level-Up)
  const shareable = (SHARE_LEVELS as readonly number[]).includes(level);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // Bei Teilen-Leveln nicht automatisch schließen (man soll in Ruhe teilen können)
    const t = shareable ? 0 : window.setTimeout(onClose, 9000);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [onClose, shareable]);

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="lvl-title">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] animate-[fade-in_0.25s_ease-out]" onClick={onClose} />
      <Confetti />
      <div className="levelup-pop relative w-full max-w-sm rounded-3xl border-4 border-yellow-300 bg-gradient-to-b from-surface to-surface-2 p-6 text-center shadow-2xl">
        <div className="levelup-badge mx-auto -mt-16 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 text-4xl font-black text-white shadow-[0_8px_30px_rgb(251_191_36/0.6)] ring-8 ring-surface">
          {level}
        </div>
        <p id="lvl-title" className="mt-4 bg-gradient-to-r from-accent via-pink-500 to-orange-400 bg-clip-text text-3xl font-black uppercase tracking-tight text-transparent">
          {labels.title}
        </p>
        <p className="mt-1 text-base font-bold">{labels.text.replace("{level}", String(level))}</p>
        {rank && (
          <p className="mt-3 inline-block rounded-full bg-accent-soft px-4 py-1.5 text-sm font-black text-accent-hover">
            {labels.newRank.replace("{rank}", rank)}
          </p>
        )}
        {shareable && (
          <ShareButton
            imagePath={`/api/share/${encodeURIComponent(username)}?level=${level}`}
            pagePath={withLocale(locale, `/u/${encodeURIComponent(username)}`)}
            text={labels.shareText.replace("{level}", String(level))}
            labels={{ share: labels.share, saved: labels.shareSaved }}
            className="mt-5 h-12 w-full bg-gradient-to-r from-pink-500 to-orange-400 text-base text-white shadow-lg"
          />
        )}
        <button ref={btn} type="button" onClick={onClose} className="mt-3 block w-full rounded-2xl bg-accent py-3 text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95">
          {labels.ok}
        </button>
      </div>
    </div>
  );
}

/** Konfetti auf einer Leinwand – leicht, ohne Zusatzpaket; respektiert „weniger Bewegung“. */
function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      c.width = innerWidth * dpr;
      c.height = innerHeight * dpr;
    };
    resize();
    const colors = ["#6c47ff", "#f472b6", "#facc15", "#34d399", "#38bdf8", "#fb923c"];
    const parts = Array.from({ length: 160 }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x: (fromLeft ? 0.05 : 0.95) * c.width,
        y: c.height * 0.75,
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 9) * dpr,
        vy: -(10 + Math.random() * 12) * dpr,
        r: (4 + Math.random() * 5) * dpr,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length],
        round: Math.random() < 0.3,
      };
    });
    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of parts) {
        p.vy += 0.35 * dpr;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - frame / 220);
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.r / 2, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        ctx.restore();
      }
      if (frame < 220) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden="true" />;
}
