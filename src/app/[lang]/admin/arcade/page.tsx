import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { withLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { requireAdmin } from "@/lib/auth/admin";
import { adminDeleteChatMessage, dismissChatReports, resolveReports, toggleHidden, togglePick } from "@/lib/arcade/picks-actions";
import { createClient } from "@/lib/supabase/server";
import { reviewCommunityGame } from "@/lib/community/actions";
import { activeSources, getHidden, getPicks, providerCatalog, providerInfo } from "@/lib/arcade/sources";
import { type ArcadeCategory, type ArcadeSource } from "@/lib/arcade/types";
import { SITE_CATEGORIES, isSiteCategory } from "@/lib/catalog";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { robots: { index: false } };

const PER_PAGE = 60;

/**
 * Admin-Bereich: Partner-Spiele durchsehen, testen, empfehlen („Aufnehmen“) oder verstecken.
 * Die öffentliche Seite zeigt alle Spiele außer den versteckten, die empfohlenen ganz vorne.
 */
export default async function AdminArcadePage({ searchParams }: PageProps<"/[lang]/admin/arcade">) {
  const { locale } = await getDictionary();
  return (
    <div className="w-full px-4 py-6 sm:px-6">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}>
        <AdminBody locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function AdminBody({ locale, searchParams }: { locale: Locale; searchParams: PageProps<"/[lang]/admin/arcade">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const sources = activeSources();
  const view = one(sp.view);
  type Tab = ArcadeSource | "picked" | "hidden";
  const tab: Tab = view === "gpx" || view === "gd" || view === "pg" || view === "picked" || view === "hidden" ? view : (sources[0] ?? "picked");
  const q = one(sp.q).trim().slice(0, 60);
  const cat = isSiteCategory(one(sp.cat)) ? one(sp.cat) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const picks = (await getPicks()) ?? null;
  const hidden = await getHidden();
  const pickedIds = new Set((picks ?? []).map((g) => g.id));
  const hiddenSet = new Set((hidden ?? []).map((g) => g.id));
  type Card = { id: string; source: ArcadeSource; title: string; banner: string; category?: ArcadeCategory };
  let games: Card[] =
    tab === "hidden"
      ? (hidden ?? [])
      : (tab === "picked" ? (picks ?? []) : await providerCatalog(tab)).filter((g) => !hiddenSet.has(g.id));
  if (cat) games = games.filter((g) => g.category === cat);
  if (q.length >= 2) {
    const needle = q.toLowerCase();
    games = games.filter((g) => g.title.toLowerCase().includes(needle));
  }
  const pages = Math.max(1, Math.ceil(games.length / PER_PAGE));
  const shown = games.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const base = withLocale(locale, "/admin/arcade");
  const link = (over: Record<string, string | number>) => {
    const p = new URLSearchParams();
    const merged = { view: tab, q, cat, page: 1, ...over };
    for (const [k, v] of Object.entries(merged)) if (v !== "" && !(k === "page" && v === 1)) p.set(k, String(v));
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "picked", label: `Empfohlen (${picks?.length ?? 0})` },
    ...sources.map((s) => ({ key: s, label: providerInfo(s).name })),
    { key: "hidden", label: `Versteckt (${hidden?.length ?? 0})` },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Spiele auswählen</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Auf der Seite erscheinen automatisch alle Spiele von GamePix, GameDistribution und Playgama. Mit „Aufnehmen“ kommt ein Spiel in die Reihe
          „Empfohlen“ ganz oben auf der Startseite. Mit „Verstecken“ verschwindet ein langweiliges Spiel für alle – auch aus deinen Listen hier.
          Unter „Versteckt“ kannst du es wieder zeigen. Mit „Testen“ öffnest du ein Spiel in einem neuen Tab.
        </p>
        {picks === null && (
          <p className="mt-3 rounded-xl border border-border bg-surface-2 p-3 text-sm font-semibold">
            Die Tabelle für die Auswahl fehlt noch: Führe die Migration <code>20261127220000_arcade_picks.sql</code> im Supabase-SQL-Editor aus.
          </p>
        )}
        {hidden === null && (
          <p className="mt-3 rounded-xl border border-border bg-surface-2 p-3 text-sm font-semibold">
            Die Tabelle für versteckte Spiele fehlt noch: Führe die Migration <code>20261128000000_arcade_hidden.sql</code> im Supabase-SQL-Editor aus.
          </p>
        )}
      </div>

      <Suspense fallback={null}>
        <StatsPanel locale={locale} />
      </Suspense>
      <Suspense fallback={null}>
        <ReportsPanel locale={locale} />
      </Suspense>
      <Suspense fallback={null}>
        <QualityPanel locale={locale} />
      </Suspense>
      <Suspense fallback={null}>
        <ChatReportsPanel />
      </Suspense>
      <Suspense fallback={null}>
        <CommunityPanel locale={locale} />
      </Suspense>

      <nav className="flex flex-wrap gap-2" aria-label="Quelle">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={link({ view: t.key, cat: "", q: "" })}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-bold transition-colors",
              tab === t.key ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <form action={base} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="view" value={tab} />
        <label className="flex flex-col gap-1 text-xs font-bold text-subtle">
          Suchen
          <input
            name="q"
            defaultValue={q}
            placeholder="Spielname …"
            className="h-10 w-56 rounded-lg border border-border bg-surface px-3 text-sm font-normal text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-subtle">
          Kategorie
          <select name="cat" defaultValue={cat} className="h-10 rounded-lg border border-border bg-surface px-3 text-sm font-normal text-foreground">
            <option value="">Alle</option>
            {SITE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-10 rounded-lg bg-surface-2 px-4 text-sm font-bold hover:bg-surface-3">
          Filtern
        </button>
        <span className="ml-auto text-sm text-muted">{games.length} Spiele</span>
      </form>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">
          {tab === "picked"
            ? "Noch keine Spiele empfohlen. Wechsle oben zu einem Anbieter und klicke bei richtig guten Spielen auf „Aufnehmen“."
            : tab === "hidden"
              ? "Keine versteckten Spiele."
              : "Keine Spiele gefunden."}
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
          {shown.map((g) => {
            const picked = pickedIds.has(g.id);
            return (
              <li key={g.id} className={cn("flex flex-col overflow-hidden rounded-2xl border bg-surface", picked ? "border-accent" : "border-border")}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Vorschaubild direkt vom Anbieter-CDN */}
                <img src={g.banner} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <p className="line-clamp-2 text-sm font-bold">{g.title}</p>
                  <p className="text-xs text-subtle">
                    {g.category ? `${g.category} · ` : ""}
                    {providerInfo(g.source).name}
                  </p>
                  {tab === "hidden" ? (
                    <form action={toggleHidden} className="mt-auto">
                      <input type="hidden" name="source" value={g.source} />
                      <input type="hidden" name="id" value={g.id} />
                      <input type="hidden" name="mode" value="show" />
                      <button type="submit" className="h-9 w-full rounded-lg bg-accent text-sm font-bold text-accent-foreground hover:bg-accent-hover">
                        Wieder zeigen
                      </button>
                    </form>
                  ) : (
                    <>
                    <div className="mt-auto flex gap-2">
                      <a
                        href={withLocale(locale, `/arcade/${g.id}`)}
                        target="_blank"
                        rel="noopener"
                        className="flex h-9 flex-1 items-center justify-center rounded-lg bg-surface-2 text-sm font-semibold hover:bg-surface-3"
                      >
                        Testen
                      </a>
                      {picks !== null && (
                        <form action={togglePick} className="flex-1">
                          <input type="hidden" name="source" value={g.source} />
                          <input type="hidden" name="id" value={g.id} />
                          <input type="hidden" name="mode" value={picked ? "remove" : "add"} />
                          <button
                            type="submit"
                            className={cn(
                              "h-9 w-full rounded-lg text-sm font-bold",
                              picked ? "border border-border-strong text-muted hover:text-foreground" : "bg-accent text-accent-foreground hover:bg-accent-hover",
                            )}
                          >
                            {picked ? "Entfernen" : "Aufnehmen"}
                          </button>
                        </form>
                      )}
                    </div>
                    {hidden !== null && (
                      <form action={toggleHidden}>
                        <input type="hidden" name="source" value={g.source} />
                        <input type="hidden" name="id" value={g.id} />
                        <input type="hidden" name="mode" value="hide" />
                        <button type="submit" className="h-8 w-full rounded-lg text-xs font-semibold text-muted hover:bg-surface-2 hover:text-foreground">
                          Verstecken
                        </button>
                      </form>
                    )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm font-semibold" aria-label="Seiten">
          {page > 1 && (
            <Link href={link({ page: page - 1 })} className="rounded-lg bg-surface-2 px-3 py-2 hover:bg-surface-3">
              ← Zurück
            </Link>
          )}
          <span className="text-muted">
            Seite {page} von {pages}
          </span>
          {page < pages && (
            <Link href={link({ page: page + 1 })} className="rounded-lg bg-surface-2 px-3 py-2 hover:bg-surface-3">
              Weiter →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

const REASON_LABEL: Record<string, string> = {
  not_loading: "lädt nicht",
  broken: "kaputt",
  inappropriate: "nicht für Kinder",
  other: "anderes",
};

/** Offene Meldungen von Spielern („funktioniert nicht“ usw.) – nur sichtbar, wenn es welche gibt. */
async function ReportsPanel({ locale }: { locale: Locale }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_game_reports");
  if (error || !data?.length) return null;
  const sources = activeSources();
  const catalogs = await Promise.all(sources.map((s) => providerCatalog(s)));
  const byKey = new Map(catalogs.flat().map((g) => [g.id.toLowerCase(), g]));
  const { data: autoRows } = await supabase.from("game_auto_hidden").select("game_key, status");
  const auto = new Set((autoRows ?? []).filter((r) => r.status === "hidden").map((r) => r.game_key));
  return (
    <section className="rounded-2xl border-2 border-amber-400/60 bg-amber-400/10 p-4">
      <h2 className="text-lg font-black">Meldungen von Spielern ({data.length})</h2>
      <p className="mt-0.5 text-sm text-muted">Teste das Spiel. Ist es kaputt oder unpassend: „Verstecken“. Sonst: „Erledigt“.</p>
      <p className="mt-0.5 text-xs text-subtle">
        Melden 5 verschiedene Konten (mind. 3 Tage alt) ein Spiel in 7 Tagen, wird es automatisch vorläufig versteckt. „Erledigt“ holt es zurück und schützt es vor erneutem Auto-Verstecken.
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {data.map((r) => {
          const g = byKey.get(r.game_key);
          return (
            <li key={r.game_key} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
              {g ? (
                // eslint-disable-next-line @next/next/no-img-element -- Vorschaubild vom Anbieter
                <img src={g.banner} alt="" className="h-12 w-16 rounded-lg object-cover" />
              ) : (
                <span className="h-12 w-16 rounded-lg bg-surface-3" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">
                  {g?.title ?? r.game_key} <span className="text-sm font-black text-amber-600 dark:text-amber-300">× {r.reports}</span>
                  {auto.has(r.game_key) && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-black text-red-600 dark:text-red-300">automatisch versteckt</span>}
                </p>
                <p className="text-xs text-muted">
                  {Object.entries(r.reasons ?? {})
                    .map(([k, n]) => `${REASON_LABEL[k] ?? k} (${n})`)
                    .join(" · ")}
                </p>
                {r.notes?.length ? <p className="mt-0.5 line-clamp-2 text-xs italic text-subtle">„{r.notes.join("“ · „")}“</p> : null}
              </div>
              <div className="flex gap-1.5">
                <a href={withLocale(locale, `/arcade/${g?.id ?? r.game_key}`)} target="_blank" rel="noopener" className="flex h-9 items-center rounded-lg bg-surface-2 px-3 text-sm font-semibold hover:bg-surface-3">
                  Testen
                </a>
                {g && (
                  <form action={toggleHidden}>
                    <input type="hidden" name="source" value={g.source} />
                    <input type="hidden" name="id" value={g.id} />
                    <input type="hidden" name="mode" value="hide" />
                    <button type="submit" className="h-9 rounded-lg border border-border-strong px-3 text-sm font-bold text-muted hover:text-foreground">
                      Verstecken
                    </button>
                  </form>
                )}
                <form action={resolveReports}>
                  <input type="hidden" name="key" value={r.game_key} />
                  <button type="submit" className="h-9 rounded-lg bg-accent px-3 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
                    Erledigt
                  </button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Gemeldete Nachrichten aus Gruppen-Chats – nur sichtbar, wenn es welche gibt. */
async function ChatReportsPanel() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_chat_reports");
  if (error || !data?.length) return null;
  return (
    <section className="rounded-2xl border-2 border-red-400/60 bg-red-400/10 p-4">
      <h2 className="text-lg font-black">Gemeldete Chat-Nachrichten ({data.length})</h2>
      <p className="mt-0.5 text-sm text-muted">Schlimm: „Löschen“ (bei Wiederholung das Mitglied sperren). Harmlos: „Behalten“.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {data.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-subtle">
                <strong className="text-foreground">{m.username}</strong> in [{m.guild_tag}] · {new Date(m.created_at).toLocaleString("de-DE")} ·{" "}
                <span className="font-black text-red-600 dark:text-red-300">{m.reports}× gemeldet</span>
              </p>
              <p className="mt-0.5 break-words text-sm">„{m.body}“</p>
            </div>
            <div className="flex gap-1.5">
              <form action={dismissChatReports}>
                <input type="hidden" name="id" value={m.id} />
                <button type="submit" className="h-9 rounded-lg border border-border-strong px-3 text-sm font-bold text-muted hover:text-foreground">
                  Behalten
                </button>
              </form>
              <form action={adminDeleteChatMessage}>
                <input type="hidden" name="id" value={m.id} />
                <button type="submit" className="h-9 rounded-lg bg-red-600 px-3 text-sm font-bold text-white hover:bg-red-700">
                  Löschen
                </button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Eingereichte Community-Spiele prüfen: testen, Rechte checken, freigeben oder ablehnen. */
async function CommunityPanel({ locale }: { locale: Locale }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_games")
    .select("id, slug, title, description, category, embed_url, cover_url, proof_url, status, created_at, owner_id")
    .in("status", ["pending", "approved"])
    .order("created_at", { ascending: true })
    .limit(200);
  if (error || !data?.length) return null;
  const { data: owners } = await supabase.from("profiles").select("id, username").in("id", [...new Set(data.map((d) => d.owner_id))]);
  const names = new Map((owners ?? []).map((o) => [o.id, o.username]));
  const pending = data.filter((d) => d.status === "pending");
  const live = data.filter((d) => d.status === "approved");
  return (
    <section className="rounded-2xl border-2 border-accent/50 bg-accent-soft p-4">
      <h2 className="text-lg font-black">Eingereichte Spiele ({pending.length} offen)</h2>
      <p className="mt-0.5 text-sm text-muted">
        Vor dem Freigeben: Spiel testen, Nachweis-Link ansehen (gehört das Spiel wirklich dem Entwickler? Bilder/Musik geklaut?), kindgerecht?
        Bei Zweifel lieber ablehnen und im Hinweis erklären, was fehlt.
      </p>
      {pending.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {pending.map((g) => (
            <li key={g.id} className="rounded-xl border border-border bg-surface p-3">
              <div className="flex flex-wrap gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- Titelbild vom Entwickler */}
                <img src={g.cover_url} alt="" className="h-20 w-28 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-black">{g.title}</p>
                  <p className="text-xs text-subtle">
                    von <strong>{names.get(g.owner_id) ?? "?"}</strong> · {g.category} · {new Date(g.created_at).toLocaleDateString("de-DE")}
                  </p>
                  {g.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{g.description}</p>}
                  <p className="mt-1 flex flex-wrap gap-3 text-xs font-bold">
                    <a href={g.embed_url} target="_blank" rel="noopener noreferrer" className="text-accent-hover hover:underline">
                      ▶ Spiel testen
                    </a>
                    {g.proof_url ? (
                      <a href={g.proof_url} target="_blank" rel="noopener noreferrer" className="text-accent-hover hover:underline">
                        🔎 Nachweis ansehen
                      </a>
                    ) : (
                      <span className="text-subtle">kein Nachweis-Link</span>
                    )}
                  </p>
                </div>
              </div>
              <form action={reviewCommunityGame} className="mt-2 flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={g.id} />
                <input name="note" maxLength={300} placeholder="Hinweis an den Entwickler (bei Ablehnung Pflicht-Tipp: warum?)" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-3 text-sm" />
                <button type="submit" name="status" value="rejected" className="h-9 rounded-lg border border-border-strong px-3 text-sm font-bold text-muted hover:text-foreground">
                  Ablehnen
                </button>
                <button type="submit" name="status" value="approved" className="h-9 rounded-lg bg-success px-3 text-sm font-bold text-white hover:brightness-110">
                  Freigeben
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {live.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-bold">Online ({live.length})</summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {live.map((g) => (
              <li key={g.id} className="flex items-center gap-2 rounded-lg bg-surface p-2 text-sm">
                <a href={withLocale(locale, `/arcade/cm-${g.slug}`)} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate font-semibold hover:underline">
                  {g.title} <span className="text-xs text-subtle">von {names.get(g.owner_id) ?? "?"}</span>
                </a>
                <form action={reviewCommunityGame}>
                  <input type="hidden" name="id" value={g.id} />
                  <input type="hidden" name="note" value="Vom Team offline genommen." />
                  <button type="submit" name="status" value="rejected" className="h-8 rounded-lg border border-border-strong px-2 text-xs font-bold text-muted hover:text-foreground">
                    Offline nehmen
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

type Stats = {
  users_total: number; users_today: number; users_7d: number; players_total: number;
  active_today: number; active_7d: number; minutes_today: number; minutes_7d: number; guilds: number;
  days: { day: string; active: number; new: number }[];
  top_games: { key: string; minutes: number; players: number }[];
};

/** Zahlen auf einen Blick (Migration G15). */
async function StatsPanel({ locale }: { locale: Locale }) {
  const { data, error } = await (await createClient()).rpc("admin_stats");
  if (error || !data) return null;
  const s = data as Stats;
  const catalogs = await Promise.all(activeSources().map((src) => providerCatalog(src)));
  const byKey = new Map(catalogs.flat().map((g) => [g.id.toLowerCase(), g]));
  const max = Math.max(1, ...s.days.map((d) => Math.max(d.active, d.new)));
  const tiles: [string, number, string][] = [
    ["Konten gesamt", s.users_total, `+${s.users_today} heute · +${s.users_7d} in 7 Tagen`],
    ["Aktiv heute", s.active_today, `${s.active_7d} in 7 Tagen`],
    ["Spielminuten heute", s.minutes_today, `${s.minutes_7d} in 7 Tagen`],
    ["Spieler mit XP", s.players_total, `${s.guilds} Gruppen`],
  ];
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="text-lg font-black">Statistik</h2>
      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="rounded-xl bg-surface-2 p-3">
            <p className="text-xs font-bold text-muted">{label}</p>
            <p className="text-2xl font-black tabular-nums">{value.toLocaleString("de-DE")}</p>
            <p className="text-[11px] text-subtle">{sub}</p>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <p className="mb-2 flex gap-4 text-xs font-bold text-muted">
          <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-accent" />aktive Spieler</span>
          <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-pink-400" />neue Konten</span>
        </p>
        <div className="flex h-36 items-end gap-1">
          {s.days.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5" title={`${d.day}: ${d.active} aktiv, ${d.new} neu`}>
              <div className="flex w-full flex-1 items-end justify-center gap-0.5">
                <div className="w-1/2 rounded-t bg-accent" style={{ height: `${(d.active / max) * 100}%` }} />
                <div className="w-1/2 rounded-t bg-pink-400" style={{ height: `${(d.new / max) * 100}%` }} />
              </div>
              <span className="text-[9px] text-subtle">{d.day.slice(0, 2)}</span>
            </div>
          ))}
        </div>
      </div>
      {s.top_games.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-bold">Meistgespielt (aktiv in den letzten 7 Tagen)</p>
          <ol className="flex flex-col gap-1 text-sm">
            {s.top_games.map((g, i) => (
              <li key={g.key} className="flex items-center gap-2">
                <span className="w-5 text-right font-black text-subtle">{i + 1}.</span>
                <a href={withLocale(locale, `/arcade/${byKey.get(g.key)?.id ?? g.key}`)} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate hover:underline">
                  {byKey.get(g.key)?.title ?? g.key}
                </a>
                <span className="tabular-nums text-muted">{g.minutes} Min. · {g.players} Spieler</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

type QualityRow = { key: string; openers: number; stayers: number; engaged: number; quit: number; avg_minutes: number };

/** Qualitäts-Erkennung: Spiele, die fast alle sofort wieder verlassen (und die beliebtesten) */
async function QualityPanel({ locale }: { locale: Locale }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_game_quality", { p_min: 8 });
  if (error || !data) return null;
  const q = data as { worst: QualityRow[]; best: QualityRow[]; games: number };
  const catalogs = await Promise.all(activeSources().map((s) => providerCatalog(s)));
  const byKey = new Map(catalogs.flat().map((g) => [g.id.toLowerCase(), g]));
  const Row = ({ r, bad }: { r: QualityRow; bad: boolean }) => {
    const g = byKey.get(r.key);
    return (
      <li className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
        {g ? (
          // eslint-disable-next-line @next/next/no-img-element -- Vorschaubild vom Anbieter
          <img src={g.banner} alt="" className="h-10 w-14 rounded-lg object-cover" />
        ) : (
          <span className="h-10 w-14 rounded-lg bg-surface-3" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{g?.title ?? r.key}</p>
          <p className="text-xs text-muted">
            {r.openers} geöffnet · {r.stayers} ≥ 1 Min. · {r.engaged} ≥ 5 Min. · Ø {r.avg_minutes} Min.
          </p>
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-black", bad ? "bg-red-500/15 text-red-600 dark:text-red-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300")}>
          {bad ? `${r.quit}% weg` : `Ø ${r.avg_minutes} Min.`}
        </span>
        <a href={withLocale(locale, `/arcade/${g?.id ?? r.key}`)} target="_blank" rel="noopener" className="flex h-9 items-center rounded-lg bg-surface-2 px-3 text-sm font-semibold hover:bg-surface-3">
          Testen
        </a>
        {bad && g && g.source !== "cm" && (
          <form action={toggleHidden}>
            <input type="hidden" name="source" value={g.source} />
            <input type="hidden" name="id" value={g.id} />
            <input type="hidden" name="mode" value="hide" />
            <button type="submit" className="h-9 rounded-lg border border-border-strong px-3 text-sm font-bold text-muted hover:text-foreground">
              Verstecken
            </button>
          </form>
        )}
      </li>
    );
  };
  return (
    <section className="rounded-2xl border border-border bg-surface-2/40 p-4">
      <h2 className="text-lg font-black">Qualitäts-Check</h2>
      <p className="mt-0.5 text-sm text-muted">
        Verglichen wird, wie viele angemeldete Spieler ein Spiel geöffnet und wie viele mindestens 1 Minute gespielt haben. Gezählt werden Spiele ab 8 Spielern ({q.games} bisher).
      </p>
      {q.games === 0 ? (
        <p className="mt-3 text-sm text-subtle">Noch zu wenig Spieler für eine Auswertung – das füllt sich nach dem Start von selbst.</p>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-black text-red-600 dark:text-red-300">Werden sofort verlassen ({q.worst.length})</h3>
            {q.worst.length === 0 ? <p className="text-sm text-subtle">Keine – super!</p> : <ul className="flex flex-col gap-2">{q.worst.map((r) => <Row key={r.key} r={r} bad />)}</ul>}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-black text-emerald-700 dark:text-emerald-300">Am längsten gespielt</h3>
            <ul className="flex flex-col gap-2">{q.best.map((r) => <Row key={r.key} r={r} bad={false} />)}</ul>
          </div>
        </div>
      )}
    </section>
  );
}
