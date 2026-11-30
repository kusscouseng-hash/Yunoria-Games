import type { Dictionary } from "@/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { GuildGoalClaim } from "./guild-goal-claim";

type Goal = { goal: number; progress: number; members: number; reward: number; hours_left: number; claimed: boolean; my_xp: number };

/** Wochenziel einer Gruppe: gemeinsamer Balken, Belohnung für alle, die mithelfen. */
export async function GuildGoal({ guildId, isMember, dict }: { guildId: string; isMember: boolean; dict: Dictionary }) {
  const t = dict.guilds.goal;
  const q = dict.engage.quests;
  const { data, error } = await (await createClient()).rpc("guild_goal", { p_guild: guildId });
  if (error || !data) return null; // Migration G11 fehlt → Karte weglassen
  const g = data as Goal;
  const done = g.progress >= g.goal;
  const pct = Math.min(100, (g.progress / g.goal) * 100);
  const time = g.hours_left >= 48 ? q.days.replace("{n}", String(Math.floor(g.hours_left / 24))) : q.hours.replace("{n}", String(g.hours_left));
  return (
    <section className="relative mt-6 overflow-hidden rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-black">
          <Icon name="target" size={24} /> {t.title}
        </h2>
        <p className="text-xs font-semibold text-subtle">{t.resets.replace("{time}", time)}</p>
      </div>
      <p className="mt-1 text-sm text-muted">{t.text.replace("{goal}", String(g.goal))}</p>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent via-pink-500 to-orange-400 transition-[width] duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-sm font-black tabular-nums">{t.progress.replace("{p}", String(g.progress)).replace("{goal}", String(g.goal))}</span>
      </div>
      {done && <p className="mt-2 text-sm font-black text-success">🎉 {t.done}</p>}
      <div className="mt-3">
        {isMember ? (
          <GuildGoalClaim done={done} claimed={g.claimed} enough={g.my_xp >= 20} reward={g.reward} labels={{ claim: t.claim, claimed: t.claimed, needXp: t.needXp }} />
        ) : (
          <p className="text-xs text-subtle">{t.onlyMembers}</p>
        )}
      </div>
    </section>
  );
}
