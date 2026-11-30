import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { withLocale, type Locale, languageAlternates } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { notFound } from "next/navigation";
import { Mosaic } from "@/components/tiles/tile-grids";
import { getDictionary } from "@/i18n/get-dictionary";
import { type Tile, CATEGORY_ICON, CATEGORY_TINT, COLLECTIONS, SITE_CATEGORIES, allTiles, forListing, isCollection, isSiteCategory } from "@/lib/catalog";
import { Icon } from "@/components/ui/icon";

export function generateStaticParams() {
  return [...COLLECTIONS, ...SITE_CATEGORIES].map((slug) => ({ slug }));
}

function labelFor(slug: string, b: Awaited<ReturnType<typeof getDictionary>>["dict"]["browse"]) {
  if (isCollection(slug)) return b.collections[slug];
  if (isSiteCategory(slug)) return b.categories[slug];
  return null;
}

export async function generateMetadata({ params }: PageProps<"/[lang]/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { locale, dict } = await getDictionary();
  const label = labelFor(slug, dict.browse);
  if (!label) return {};
  return {
    title: label,
    description: dict.meta.categoryDesc.replace("{cat}", label),
    alternates: { canonical: `/${locale}/c/${slug}`, languages: languageAlternates(`/c/${slug}`) },
  };
}

/** Kacheln pro Seite – damit Listen mit Tausenden Spielen schnell laden */
const PER_PAGE = 96;

async function PagedGrid({
  slug,
  tiles,
  pages,
  searchParams,
  dict,
  locale,
}: {
  slug: string;
  tiles: Tile[];
  pages: number;
  searchParams: PageProps<"/[lang]/c/[slug]">["searchParams"];
  dict: Dictionary;
  locale: Locale;
}) {
  const sp = await searchParams;
  const raw = Number(typeof sp.page === "string" ? sp.page : 1);
  const page = Number.isInteger(raw) ? Math.min(Math.max(raw, 1), pages) : 1;
  const shown = tiles.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const b = dict.browse;
  const href = (n: number) => withLocale(locale, `/c/${slug}${n > 1 ? `?page=${n}` : ""}`);
  // Seitenzahlen: erste, letzte und zwei um die aktuelle herum
  const nums = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  const link = "flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-bold transition-colors";
  return (
    <>
      <Mosaic tiles={shown} originalLabel={b.original} bigEvery={slug === "originals" ? 0 : 13} />
      {pages > 1 && (
        <nav aria-label={b.pagesLabel} className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
          {page > 1 && (
            <Link href={href(page - 1)} className={`${link} bg-surface-2 hover:bg-surface-3`}>
              ← {b.prev}
            </Link>
          )}
          {nums.map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              {i > 0 && n - nums[i - 1] > 1 && <span className="text-subtle">…</span>}
              <Link
                href={href(n)}
                aria-current={n === page ? "page" : undefined}
                className={`${link} ${n === page ? "bg-accent text-white" : "bg-surface-2 hover:bg-surface-3"}`}
              >
                {n}
              </Link>
            </span>
          ))}
          {page < pages && (
            <Link href={href(page + 1)} className={`${link} bg-surface-2 hover:bg-surface-3`}>
              {b.next} →
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

export default async function ListingPage({ params, searchParams }: PageProps<"/[lang]/c/[slug]">) {
  const { slug } = await params;
  if (!isCollection(slug) && !isSiteCategory(slug)) notFound();
  const { locale, dict } = await getDictionary();
  const b = dict.browse;
  const tiles = forListing(slug, await allTiles(locale));
  const pages = Math.max(1, Math.ceil(tiles.length / PER_PAGE));
  return (
    <div className="w-full px-4 py-5 sm:px-6">
      <div className="mb-5 flex items-center gap-3">
        <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm" style={{ background: `${CATEGORY_TINT[slug]}38`, boxShadow: `inset 0 0 0 2px ${CATEGORY_TINT[slug]}70` }}>
          <Icon name={CATEGORY_ICON[slug]} size={36} />
        </span>
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{labelFor(slug, b)}</h1>
          <p className="text-sm text-muted">{b.gamesCount.replace("{n}", String(tiles.length))}</p>
        </div>
      </div>
      {tiles.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">{dict.arcade.empty}</p>
      ) : (
        <Suspense fallback={<Mosaic tiles={tiles.slice(0, PER_PAGE)} originalLabel={b.original} bigEvery={13} />}>
          <PagedGrid slug={slug} tiles={tiles} pages={pages} searchParams={searchParams} dict={dict} locale={locale} />
        </Suspense>
      )}
    </div>
  );
}
