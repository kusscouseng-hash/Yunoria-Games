import type { Dictionary } from "@/i18n/dictionaries/en";
import { TIER_COLOR, badgeStates, type BadgeStats } from "@/lib/badges";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

/** Abzeichen-Raster: erreichte Stufe farbig, sonst grau mit nächstem Ziel. */
export function BadgeList({ stats, dict, compact = false }: { stats: BadgeStats; dict: Dictionary; compact?: boolean }) {
  const g = dict.engage;
  const states = badgeStates(stats);
  return (
    <ul className={cn("grid gap-2.5", compact ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-2 sm:grid-cols-3")}>
      {states.map((s) => {
        const info = g.badges[s.id];
        const color = s.tier ? TIER_COLOR[s.tier] : undefined;
        const goal = s.next !== null ? info.goal.replace("{n}", String(s.next)) : null;
        return (
          <li
            key={s.id}
            title={goal ? g.badgeNext.replace("{goal}", goal) : g.badgeDone}
            className={cn("flex items-center gap-3 rounded-2xl border bg-surface-2 p-3", s.tier ? "border-transparent" : "border-border opacity-60")}
            style={color ? { boxShadow: `inset 0 0 0 2px ${color}` } : undefined}
          >
            <span
              aria-hidden="true"
              className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", !s.tier && "grayscale")}
              style={{ background: color ? `${color}33` : "var(--color-surface-3)" }}
            >
              <Icon name={s.icon} size={28} />
            </span>
            {!compact && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{info.name}</p>
                <p className="truncate text-xs" style={{ color: color ?? "var(--color-subtle)" }}>
                  {s.tier ? g.tiers[s.tier] : "—"}
                  {goal && <span className="text-subtle"> · {g.badgeNext.replace("{goal}", goal)}</span>}
                </p>
              </div>
            )}
            {compact && <span className="sr-only">{`${info.name}: ${s.tier ? g.tiers[s.tier] : "—"}`}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Karte „Abzeichen“ für Konto- und Profilseite (lädt die Zahlen selbst). */
export async function BadgesCard({ userId, dict }: { userId: string; dict: Dictionary }) {
  const { createPublicClient } = await import("@/lib/supabase/public");
  const { data, error } = await createPublicClient().rpc("badge_stats", { p_user: userId });
  if (error || !data) return null;
  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
        <Icon name="medal" size={24} /> {dict.engage.badgesTitle}
      </h2>
      <BadgeList stats={data as BadgeStats} dict={dict} />
    </section>
  );
}
