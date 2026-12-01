import { BGS, HAIR_COLORS, SHIRTS, SKINS, type AvatarCfg } from "@/lib/shop";

/** Gebauter Avatar als SVG (Kopf, Frisur, Augen, Mund, Hut, Brille, Extra). Reine Darstellung. */
export function GameAvatar({ cfg, size = 40, className }: { cfg: AvatarCfg; size?: number; className?: string }) {
  const skin = SKINS[cfg.skin] ?? SKINS[0];
  const hair = HAIR_COLORS[cfg.hairColor] ?? HAIR_COLORS[0];
  const ink = "#2b1d14";
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      <rect width="100" height="100" fill={BGS[cfg.bg] ?? BGS[0]} />
      <HairBack id={cfg.hair} c={hair} />
      {/* Körper */}
      <path d="M14 104 Q14 76 50 75 Q86 76 86 104Z" fill={SHIRTS[cfg.bg] ?? SHIRTS[0]} />
      <rect x="43" y="62" width="14" height="16" rx="5" fill={skin} />
      <rect x="43" y="62" width="14" height="6" fill="#000" opacity=".08" />
      {/* Kopf */}
      <circle cx="26.5" cy="47" r="5" fill={skin} />
      <circle cx="73.5" cy="47" r="5" fill={skin} />
      <circle cx="50" cy="45" r="24" fill={skin} />
      {cfg.extra === "earring" && <circle cx="26" cy="54" r="2.4" fill="#facc15" />}
      <HairFront id={cfg.hair} c={hair} />
      <Eyes id={cfg.eyes} ink={ink} />
      <Mouth n={cfg.mouth} ink={ink} />
      <Extra id={cfg.extra} />
      <Glasses id={cfg.glasses} />
      <Hat id={cfg.hat} />
      {cfg.extra === "halo" && <ellipse cx="50" cy="7" rx="17" ry="4.5" fill="none" stroke="#facc15" strokeWidth="3.5" />}
    </svg>
  );
}

function HairBack({ id, c }: { id: string; c: string }) {
  switch (id) {
    case "long":
      return <path d="M24 42 Q24 16 50 16 Q76 16 76 42 L79 80 Q50 87 21 80Z" fill={c} />;
    case "bob":
      return <path d="M23 44 Q23 16 50 16 Q77 16 77 44 L77 64 Q50 70 23 64Z" fill={c} />;
    case "afro":
      return <circle cx="50" cy="38" r="32" fill={c} />;
    case "ponytail":
      return <path d="M70 34 Q92 40 84 70 Q80 58 72 52Z" fill={c} />;
    case "twintails":
      return (
        <>
          <ellipse cx="21" cy="62" rx="7" ry="15" fill={c} />
          <ellipse cx="79" cy="62" rx="7" ry="15" fill={c} />
        </>
      );
    case "bun":
      return <circle cx="50" cy="16" r="10" fill={c} />;
    default:
      return null;
  }
}

function HairFront({ id, c }: { id: string; c: string }) {
  const top = "M26 44 Q25 18 50 18 Q75 18 74 44 Q70 30 50 29 Q30 30 26 44Z";
  switch (id) {
    case "short":
    case "ponytail":
    case "twintails":
    case "bun":
      return <path d={top} fill={c} />;
    case "long":
    case "bob":
      return <path d="M26 46 Q25 17 50 17 Q75 17 74 46 Q66 30 56 30 Q52 36 44 31 Q32 32 26 46Z" fill={c} />;
    case "sidepart":
      return <path d="M26 46 Q24 18 50 17 Q76 18 74 44 Q66 26 44 28 Q32 30 26 46Z" fill={c} />;
    case "spiky":
      return <path d="M25 44 L24 26 L32 30 L34 14 L42 24 L50 10 L56 24 L66 14 L66 28 L76 24 L75 44 Q70 30 50 29 Q30 30 25 44Z" fill={c} />;
    case "curly":
      return (
        <g fill={c}>
          {[[29, 34, 8], [37, 25, 9], [50, 21, 9.5], [63, 25, 9], [71, 34, 8], [27, 43, 6], [73, 43, 6]].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case "mohawk":
      return <path d="M44 34 L43 9 Q50 2 57 9 L56 34Z" fill={c} />;
    case "afro":
      return <path d="M28 40 Q32 26 50 26 Q68 26 72 40 Q62 32 50 33 Q38 32 28 40Z" fill={c} />;
    case "bald":
      return <ellipse cx="42" cy="28" rx="6" ry="3" fill="#fff" opacity=".35" />;
    default:
      return null;
  }
}

function Eyes({ id, ink }: { id: string; ink: string }) {
  const L = 41;
  const R = 59;
  const y = 46;
  const arc = (x: number) => <path d={`M${x - 4} ${y + 1} Q${x} ${y - 4} ${x + 4} ${y + 1}`} fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />;
  const dot = (x: number, r = 3) => <circle cx={x} cy={y} r={r} fill={ink} />;
  const star = (x: number) => (
    <path transform={`translate(${x} ${y})`} d="M0 -5 L1.5 -1.5 L5 -1.5 L2.2 0.8 L3.2 4.5 L0 2.3 L-3.2 4.5 L-2.2 0.8 L-5 -1.5 L-1.5 -1.5Z" fill="#f59e0b" stroke={ink} strokeWidth=".8" />
  );
  switch (id) {
    case "happy":
      return <>{arc(L)}{arc(R)}</>;
    case "sleepy":
      return (
        <g stroke={ink} strokeWidth="2.6" strokeLinecap="round">
          <line x1={L - 4} y1={y} x2={L + 4} y2={y} />
          <line x1={R - 4} y1={y} x2={R + 4} y2={y} />
        </g>
      );
    case "wink":
      return <>{dot(L)}{arc(R)}</>;
    case "sparkle":
      return (
        <>
          {dot(L, 4.5)}
          {dot(R, 4.5)}
          <circle cx={L + 1.5} cy={y - 1.5} r="1.5" fill="#fff" />
          <circle cx={R + 1.5} cy={y - 1.5} r="1.5" fill="#fff" />
        </>
      );
    case "stars":
      return <>{star(L)}{star(R)}</>;
    default:
      return <>{dot(L)}{dot(R)}</>;
  }
}

function Mouth({ n, ink }: { n: number; ink: string }) {
  switch (n) {
    case 1:
      return <path d="M42 55 Q50 66 58 55Z" fill="#7f1d1d" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />;
    case 2:
      return <line x1="44" y1="57" x2="56" y2="57" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />;
    case 3:
      return <circle cx="50" cy="57.5" r="3" fill="#7f1d1d" stroke={ink} strokeWidth="1.4" />;
    case 4:
      return (
        <>
          <path d="M44 55 Q50 61 56 55" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M49 58 Q51 64 54 58Z" fill="#f472b6" />
        </>
      );
    default:
      return <path d="M44 55 Q50 61 56 55" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />;
  }
}

function Extra({ id }: { id: string }) {
  switch (id) {
    case "blush":
      return (
        <g fill="#fb7185" opacity=".45">
          <ellipse cx="35" cy="54" rx="4.5" ry="2.8" />
          <ellipse cx="65" cy="54" rx="4.5" ry="2.8" />
        </g>
      );
    case "freckles":
      return (
        <g fill="#92400e" opacity=".55">
          {[[34, 52], [37, 55], [32, 55], [66, 52], [63, 55], [68, 55]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1" />
          ))}
        </g>
      );
    case "bandage":
      return (
        <g transform="rotate(-20 64 54)">
          <rect x="58" y="51" width="12" height="5" rx="2" fill="#fcd9b6" stroke="#d6a77a" strokeWidth=".8" />
          <line x1="64" y1="51.5" x2="64" y2="55.5" stroke="#d6a77a" strokeWidth=".8" />
        </g>
      );
    default:
      return null;
  }
}

function Glasses({ id }: { id: string }) {
  const k = "#1f2937";
  switch (id) {
    case "round":
      return (
        <g fill="none" stroke={k} strokeWidth="2">
          <circle cx="41" cy="46" r="7" />
          <circle cx="59" cy="46" r="7" />
          <line x1="48" y1="46" x2="52" y2="46" />
        </g>
      );
    case "square":
      return (
        <g fill="none" stroke={k} strokeWidth="2">
          <rect x="33" y="40" width="15" height="11" rx="2" />
          <rect x="52" y="40" width="15" height="11" rx="2" />
          <line x1="48" y1="45" x2="52" y2="45" />
        </g>
      );
    case "shades":
      return (
        <g fill={k}>
          <rect x="32" y="41" width="16" height="10" rx="4" />
          <rect x="52" y="41" width="16" height="10" rx="4" />
          <rect x="47" y="43" width="6" height="2" />
          <rect x="35" y="43" width="5" height="2" fill="#fff" opacity=".35" />
        </g>
      );
    case "stargl": {
      const s = "M0 -8 L2.4 -2.4 L8 -2.4 L3.6 1.2 L5.2 7 L0 3.6 L-5.2 7 L-3.6 1.2 L-8 -2.4 L-2.4 -2.4Z";
      return (
        <g fill="#f472b6" fillOpacity=".55" stroke="#db2777" strokeWidth="1.5">
          <path transform="translate(41 46)" d={s} />
          <path transform="translate(59 46)" d={s} />
        </g>
      );
    }
    case "monocle":
      return (
        <g fill="none" stroke="#b45309" strokeWidth="2">
          <circle cx="59" cy="46" r="7.5" />
          <path d="M66 48 Q72 60 68 72" strokeWidth="1.2" />
        </g>
      );
    case "pixel":
      return (
        <g fill="#000">
          <rect x="30" y="41" width="40" height="3" />
          <rect x="33" y="44" width="13" height="6" />
          <rect x="54" y="44" width="13" height="6" />
          <rect x="35" y="45" width="3" height="3" fill="#fff" />
          <rect x="56" y="45" width="3" height="3" fill="#fff" />
        </g>
      );
    default:
      return null;
  }
}

function Hat({ id }: { id: string }) {
  switch (id) {
    case "cap":
      return (
        <g>
          <path d="M24 35 Q25 13 50 13 Q75 13 76 35Z" fill="#ef4444" />
          <path d="M50 31 L90 33 Q89 38 50 36Z" fill="#b91c1c" />
          <circle cx="50" cy="14" r="2.5" fill="#b91c1c" />
        </g>
      );
    case "beanie":
      return (
        <g>
          <path d="M24 36 Q24 9 50 9 Q76 9 76 36Z" fill="#14b8a6" />
          <rect x="22" y="30" width="56" height="9" rx="4" fill="#0f766e" />
          <circle cx="50" cy="8" r="5.5" fill="#f1f5f9" />
        </g>
      );
    case "bow":
      return (
        <g fill="#ec4899" stroke="#be185d" strokeWidth="1">
          <path d="M66 22 L56 15 L57 29Z" />
          <path d="M66 22 L76 15 L75 29Z" />
          <circle cx="66" cy="22" r="3" fill="#be185d" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path d="M23 46 Q23 14 50 14 Q77 14 77 46" fill="none" stroke="#334155" strokeWidth="4" />
          <rect x="17" y="40" width="10" height="16" rx="4" fill="#8b5cf6" />
          <rect x="73" y="40" width="10" height="16" rx="4" fill="#8b5cf6" />
        </g>
      );
    case "catears":
      return (
        <g>
          <path d="M26 30 L28 8 L44 22Z" fill="#334155" />
          <path d="M74 30 L72 8 L56 22Z" fill="#334155" />
          <path d="M30 25 L31 14 L39 21Z" fill="#f9a8d4" />
          <path d="M70 25 L69 14 L61 21Z" fill="#f9a8d4" />
        </g>
      );
    case "wizard":
      return (
        <g>
          <path d="M30 30 L52 1 L70 30Z" fill="#6d28d9" />
          <ellipse cx="50" cy="30" rx="28" ry="5" fill="#5b21b6" />
          <path transform="translate(52 18)" d="M0 -4 L1.2 -1.2 L4 -1.2 L1.8 .6 L2.6 3.6 L0 1.8 L-2.6 3.6 L-1.8 .6 L-4 -1.2 L-1.2 -1.2Z" fill="#facc15" />
        </g>
      );
    case "crown":
      return (
        <g>
          <path d="M30 27 L29 10 L38 19 L44 6 L50 17 L56 6 L62 19 L71 10 L70 27Z" fill="#facc15" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="50" cy="22" r="2.5" fill="#ef4444" />
          <circle cx="39" cy="23" r="1.8" fill="#3b82f6" />
          <circle cx="61" cy="23" r="1.8" fill="#22c55e" />
        </g>
      );
    default:
      return null;
  }
}
