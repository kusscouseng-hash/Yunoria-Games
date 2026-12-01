import { Suspense } from "react";
import type { Metadata } from "next";
import { Countdown } from "@/components/soon/countdown";
import { withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDictionary();
  return { title: dict.soon.title, description: dict.soon.text };
}

/** „Bald verfügbar“: deckt die ganze Seite ab (Kopfleiste/Seitenleiste bleiben darunter verborgen) */
export default async function SoonPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale, dict } = await getDictionary();
  const t = dict.soon;
  return (
    <div className="fixed inset-0 z-[300] overflow-y-auto bg-gradient-to-br from-violet-600 via-pink-500 to-amber-400 text-white">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center px-5 py-12 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- kleines SVG-Logo */}
        <img src="/brand/emblem.svg" alt="" width={120} height={120} className="h-28 w-28 animate-[bounce_2.4s_ease-in-out_infinite] drop-shadow-xl" />
        <h1 className="mt-4 text-4xl font-black tracking-tight drop-shadow sm:text-5xl">{t.title}</h1>
        <p className="mt-3 max-w-lg text-lg font-semibold text-white/90">{t.text}</p>
        <p className="mt-6 rounded-full bg-black/20 px-5 py-2 text-base font-black">{t.starts}</p>
        <div className="mt-5">
          <Countdown labels={t} />
        </div>
        <ul className="mt-8 grid w-full gap-2 text-left sm:grid-cols-3">
          {[["🎮", t.f1], ["⭐", t.f2], ["🤝", t.f3]].map(([e, txt]) => (
            <li key={txt} className="rounded-2xl bg-white/15 p-4 text-sm font-bold backdrop-blur">
              <span className="mb-1 block text-2xl">{e}</span>
              {txt}
            </li>
          ))}
        </ul>
        <form action={withLocale(locale, "/preview")} method="get" className="mt-10 flex w-full max-w-sm flex-col items-center gap-2">
          <label htmlFor="code" className="text-sm font-bold text-white/85">
            {t.tester}
          </label>
          <div className="flex w-full gap-2">
            <input id="code" name="code" type="password" autoComplete="off" maxLength={60} className="h-11 min-w-0 flex-1 rounded-full border-0 bg-white/90 px-4 text-base text-slate-900 outline-none focus:ring-4 focus:ring-white/60" />
            <button type="submit" className="h-11 shrink-0 rounded-full bg-slate-900 px-5 text-sm font-black text-white hover:bg-slate-800">
              {t.codeButton}
            </button>
          </div>
          <Suspense fallback={null}>
            <WrongCode searchParams={searchParams} text={t.wrong} />
          </Suspense>
        </form>
      </div>
    </div>
  );
}

async function WrongCode({ searchParams, text }: { searchParams: Promise<Record<string, string | string[] | undefined>>; text: string }) {
  if ((await searchParams).wrong !== "1") return null;
  return <p className="text-sm font-black text-yellow-100">{text}</p>;
}
