import Link from "next/link";
import type { Tile } from "@/lib/catalog";
import { GameTile, WideTile } from "./game-tile";
import { ScrollRow } from "./scroll-row";
import { Icon, type IconName } from "@/components/ui/icon";

/**
 * Dichtes Mosaik aus quadratischen Kacheln. Einzelne Kacheln sind doppelt so groß
 * (eigene Spiele immer, sonst jede 11. Kachel), die Lücken füllt das Raster selbst.
 */
export function Mosaic({ tiles, originalLabel, bigEvery = 11 }: { tiles: Tile[]; originalLabel: string; bigEvery?: number }) {
  return (
    <div className="grid grid-flow-dense grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-3.5">
      {tiles.map((t, i) => (
        <GameTile
          key={t.key}
          tile={t}
          originalLabel={originalLabel}
          big={t.kind === "own" || (bigEvery > 0 && i % bigEvery === 3)}
          priority={i < 12}
        />
      ))}
    </div>
  );
}

/** Waagerechte Reihe mit Überschrift und „Alle anzeigen“ */
export function TileRow({
  title,
  icon,
  href,
  showAll,
  tiles,
  originalLabel,
  size = "md",
  tint,
  prevLabel = "‹",
  nextLabel = "›",
}: {
  prevLabel?: string;
  nextLabel?: string;
  tint?: string;
  size?: "md" | "lg";
  title: string;
  icon?: IconName;
  href?: string;
  showAll: string;
  tiles: Tile[];
  originalLabel: string;
}) {
  if (tiles.length === 0) return null;
  return (
    <section>
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-xl font-black tracking-tight sm:text-2xl">
          {icon && (
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl shadow-sm" style={tint ? { background: `${tint}38`, boxShadow: `inset 0 0 0 2px ${tint}70` } : { background: "var(--color-surface-2)" }}>
              <Icon name={icon} size={26} />
            </span>
          )}
          {title}
        </h2>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-semibold text-accent-hover hover:underline">
            {showAll}
          </Link>
        )}
      </div>
      <ScrollRow prevLabel={prevLabel} nextLabel={nextLabel}>
        {tiles.map((t) => (
          <WideTile key={t.key} tile={t} originalLabel={originalLabel} size={size} />
        ))}
      </ScrollRow>
    </section>
  );
}
