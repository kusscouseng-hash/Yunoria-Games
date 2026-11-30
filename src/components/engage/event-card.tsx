import Link from "next/link";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getCurrentUser } from "@/lib/auth/session";
import { EVENTS, isEventId } from "@/lib/events";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { FramedAvatar } from "./framed-avatar";
import { EventSteps, type EventStep } from "./event-steps";

/** Banner des laufenden Saison-Events (nur während eines Events sichtbar). */
export async function EventCard({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const { data: cur, error } = await createPublicClient().rpc("current_event");
  const ev = cur?.[0];
  if (error || !ev || !isEventId(ev.event)) return null;
  const user = await getCurrentUser();
  let progress: { minutes: number; steps: EventStep[] } | null = null;
  if (user) {
    const { data } = await (await createClient()).rpc("event_progress");
    progress = (data as { minutes: number; steps: EventStep[] } | null) ?? null;
  }
  return <EventBanner locale={locale} dict={dict} event={ev.event} daysLeft={ev.days_left} progress={progress} />;
}

/** Anzeige des Banners (ohne Datenabruf). */
export function EventBanner({
  locale,
  dict,
  event,
  daysLeft,
  progress,
}: {
  locale: Locale;
  dict: Dictionary;
  event: keyof typeof EVENTS;
  daysLeft: number;
  progress: { minutes: number; steps: EventStep[] } | null;
}) {
  const e = dict.engage.events;
  const meta = EVENTS[event];
  const ev = { event, days_left: daysLeft };
  const titleNames = dict.engage.cosmetics.titleNames as Record<string, string>;

  return (
    <section
      className="relative overflow-hidden rounded-2xl p-4 text-white shadow-lg [text-shadow:0_1px_3px_rgb(0_0_0/0.28)] sm:p-5"
      style={{ background: `linear-gradient(120deg, ${meta.from}, ${meta.to})` }}
    >
      {ev.event === "winter" && (
        <div className="event-snow" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                fontSize: `${10 + ((i * 7) % 10)}px`,
                animationDuration: `${6 + ((i * 5) % 7)}s`,
                animationDelay: `${-((i * 3) % 9)}s`,
                ["--drift" as string]: `${((i % 5) - 2) * 15}px`,
              }}
            >
              ❄
            </span>
          ))}
        </div>
      )}
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/25 backdrop-blur-sm">
            <Icon name={meta.icon} size={38} />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-xl font-black drop-shadow-sm sm:text-2xl">{e.names[ev.event]}</span>
              <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-xs font-bold">
                {ev.days_left <= 1 ? e.lastDay : e.daysLeft.replace("{n}", String(ev.days_left))}
              </span>
            </p>
            <p className="mt-1 max-w-2xl text-sm font-medium text-white/90">{e.texts[ev.event]}</p>
            <div className="mt-2 flex items-center gap-2 text-xs font-bold">
              <FramedAvatar frame={meta.frame} size={28}>
                <span className="block h-7 w-7 rounded-full bg-white/40" />
              </FramedAvatar>
              <span className="rounded-full bg-white/25 px-2 py-0.5">{titleNames[meta.title]}</span>
            </div>
          </div>
        </div>
        <div className="w-full shrink-0 lg:w-[420px]">
          {progress ? (
            <EventSteps
              minutes={progress.minutes}
              steps={progress.steps}
              labels={{ progress: e.progress, claim: e.claim, claimed: e.claimed, reward: e.reward }}
            />
          ) : (
            <Link href={withLocale(locale, "/login")} className="flex h-11 items-center justify-center rounded-xl bg-white font-black text-slate-900 shadow hover:scale-[1.02]">
              {e.signIn}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
