import Link from "next/link";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { QuestList, type Quest } from "./quest-list";

type Data = { ends_at: string; hours_left: number; quests: Quest[] };

/** Wochen-Aufgaben: fünf kleine Ziele mit Extra-XP, jeden Montag neu. */
export async function WeeklyQuests({ locale, dict, compact }: { locale: Locale; dict: Dictionary; compact?: boolean }) {
  const q = dict.engage.quests;
  const user = await getCurrentUser();
  if (!user) {
    if (compact) return null;
    return (
      <section className="rounded-2xl border border-border bg-surface p-4">
        <Title text={q.title} />
        <p className="mt-2 text-sm text-muted">
          <Link href={withLocale(locale, "/login")} className="font-semibold text-accent-hover hover:underline">
            {q.signIn}
          </Link>
        </p>
      </section>
    );
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("weekly_quests");
  // Migration noch nicht ausgeführt → Karte einfach weglassen
  if (error || !data) return null;
  const d = data as Data;
  const hours = d.hours_left;
  const time = hours >= 48 ? q.days.replace("{n}", String(Math.floor(hours / 24))) : q.hours.replace("{n}", String(hours));

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Title text={q.title} />
        <p className="text-xs font-semibold text-subtle">{q.resets.replace("{time}", time)}</p>
      </div>
      <QuestList
        quests={d.quests}
        labels={{
          claim: q.claim,
          claimed: q.claimed,
          got: q.got,
          allDone: q.allDone,
          items: Object.fromEntries(d.quests.map((x) => [x.id, (q.items as Record<string, string>)[x.id]?.replace("{n}", String(x.goal)) ?? x.id])),
        }}
      />
    </section>
  );
}

function Title({ text }: { text: string }) {
  return (
    <h2 className="flex items-center gap-2.5 text-lg font-black tracking-tight">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft ring-2 ring-accent/30" aria-hidden="true">
        <Icon name="target" size={24} />
      </span>
      {text}
    </h2>
  );
}
