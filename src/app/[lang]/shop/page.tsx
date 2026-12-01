import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShopEditor } from "@/components/shop/shop-editor";
import { Icon } from "@/components/ui/icon";
import { withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { getDictionary } from "@/i18n/get-dictionary";
import { getCurrentUser } from "@/lib/auth/session";
import { AVATAR_BUILDER, parseAvatar, type ShopState } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: AVATAR_BUILDER ? dict.shop.title : dict.shop.nav, robots: { index: false } };
}

export default async function ShopPage() {
  const { locale, dict } = await getDictionary();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/20">
          <Icon name="gem" size={32} />
        </span>
        {AVATAR_BUILDER ? dict.shop.title : dict.shop.nav}
      </h1>
      <p className="mt-2 text-muted">{AVATAR_BUILDER ? dict.shop.intro : dict.shop.introSimple}</p>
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
        <Link href={`${withLocale(locale, "/login")}?next=${encodeURIComponent(withLocale(locale, "/shop"))}`} className="font-bold text-accent-hover hover:underline">
          {dict.shop.signIn}
        </Link>
      </p>
    );
  }
  const { data, error } = await (await createClient()).rpc("my_shop");
  if (error || !data) return <p className="mt-5 rounded-2xl border border-border bg-surface p-5 text-sm text-muted">{dict.shop.errors.generic}</p>;
  const raw = data as ShopState;
  const initial: ShopState = { ...raw, owned: raw.owned ?? [], items: raw.items ?? [], avatar: parseAvatar(raw.avatar) };
  return <ShopEditor initial={initial} photoUrl={user.avatarUrl} username={user.username} labels={dict.shop} />;
}
