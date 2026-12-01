import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PassBoard, type PassState } from "@/components/shop/pass-board";
import { Icon } from "@/components/ui/icon";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: dict.pass.title, robots: { index: false } };
}

export default async function PassPage() {
  const { locale, dict } = await getDictionary();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/20">
          <Icon name="star" size={32} />
        </span>
        {dict.pass.title}
      </h1>
      <p className="mt-2 text-muted">{dict.pass.intro.replace("{per}", "150")}</p>
      <Suspense fallback={<div className="mt-5 h-96 animate-pulse rounded-2xl bg-surface" />}>
        <Body locale={locale} dict={dict} />
      </Suspense>
    </div>
  );
}

async function Body({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-5 rounded-2xl border border-border bg-surface p-5 text-center">
        <Link href={`${withLocale(locale, "/login")}?next=${encodeURIComponent(withLocale(locale, "/pass"))}`} className="font-bold text-accent-hover hover:underline">
          {dict.pass.signIn}
        </Link>
      </p>
    );
  }
  const { data, error } = await (await createClient()).rpc("pass_state");
  if (error || !data) return <p className="mt-5 rounded-2xl border border-border bg-surface p-5 text-sm text-muted">{dict.shop.errors.generic}</p>;
  return <PassBoard initial={data as PassState} labels={dict.pass} itemNames={dict.shop.items as Record<string, string>} />;
}
