import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SubmitForm } from "@/components/community-games/submit-form";
import { Icon } from "@/components/ui/icon";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { SITE_CATEGORIES } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { withdrawCommunityGame } from "@/lib/community/actions";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: dict.submitGame.title, description: dict.submitGame.intro };
}

/** Spiel einreichen: Regeln, Formular und eigene Einreichungen mit Status. */
export default async function SubmitPage() {
  const { locale, dict } = await getDictionary();
  const t = dict.submitGame;
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft">
          <Icon name="joystick" size={32} />
        </span>
        {t.title}
      </h1>
      <p className="mt-2 text-muted">{t.intro}</p>
      <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-lg font-black">{t.rulesTitle}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {(t.rules as unknown as string[]).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <Suspense fallback={<div className="mt-5 h-96 animate-pulse rounded-2xl bg-surface" />}>
        <Body locale={locale} dict={dict} />
      </Suspense>
    </div>
  );
}

async function Body({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.submitGame;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-5 rounded-2xl border border-border bg-surface p-5 text-center">
        <Link href={`${withLocale(locale, "/login")}?next=${encodeURIComponent(withLocale(locale, "/submit"))}`} className="font-bold text-accent-hover hover:underline">
          {t.signIn}
        </Link>
      </p>
    );
  }
  const { data: mine } = await (await createClient())
    .from("community_games")
    .select("id, slug, title, status, review_note, cover_url, created_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });
  const statusColor = { pending: "bg-amber-400/20 text-amber-700 dark:text-amber-300", approved: "bg-success/15 text-success", rejected: "bg-red-500/15 text-red-600 dark:text-red-300" } as const;
  return (
    <>
      <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
        <SubmitForm labels={t} categories={SITE_CATEGORIES.map((k) => ({ key: k, label: dict.browse.categories[k] }))} />
      </section>
      <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-lg font-black">{t.mine}</h2>
        {!mine?.length ? (
          <p className="mt-2 text-sm text-muted">{t.none}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {mine.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-2 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- Titelbild vom Entwickler */}
                <img src={g.cover_url} alt="" className="h-12 w-16 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {g.status === "approved" ? (
                      <Link href={withLocale(locale, `/arcade/cm-${g.slug}`)} className="hover:underline">
                        {g.title}
                      </Link>
                    ) : (
                      g.title
                    )}
                  </p>
                  <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-black", statusColor[g.status])}>{t.status[g.status]}</span>
                  {g.review_note && <p className="mt-1 text-xs text-muted">{t.note.replace("{note}", g.review_note)}</p>}
                </div>
                {g.status === "pending" && (
                  <form action={withdrawCommunityGame}>
                    <input type="hidden" name="id" value={g.id} />
                    <button type="submit" className="h-9 rounded-lg border border-border-strong px-3 text-sm font-bold text-muted hover:text-foreground">
                      {t.withdraw}
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
