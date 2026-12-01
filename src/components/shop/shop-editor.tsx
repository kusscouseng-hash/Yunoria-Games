"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries/en";
import {
  buyItem,
  equipBanner,
  equipNameColor,
  saveAvatar,
  type ShopError,
} from "@/lib/shop-actions";
import {
  AVATAR_BUILDER,
  BGS,
  DEFAULT_AVATAR,
  HAIR_COLORS,
  MOUTHS,
  SKINS,
  SPECIAL_SOURCE,
  bannerStyle,
  canUse,
  type AvatarCfg,
  type ItemKind,
  type ShopState,
} from "@/lib/shop";
import { cn } from "@/lib/cn";
import { GameAvatar } from "./game-avatar";
import { PlayerName } from "./player-name";
import { Avatar } from "@/components/community/avatar";

type Labels = Dictionary["shop"];
const AVATAR_KINDS = ["hair", "eyes", "hat", "glasses", "extra"] as const;
type AvatarKind = (typeof AVATAR_KINDS)[number];
// Baukasten aus → nur Hintergründe und Eis
const TABS: ItemKind[] = AVATAR_BUILDER
  ? ["hair", "eyes", "hat", "glasses", "extra", "banner", "namecolor", "freeze"] : ["banner", "namecolor", "freeze"];

/** Shop + Avatar-Baukasten: anprobieren, kaufen, speichern. Preise und Besitz kommen vom Server. */
export function ShopEditor({
  initial,
  photoUrl,
  username,
  labels,
}: {
  initial: ShopState;
  photoUrl: string | null;
  username: string;
  labels: Labels;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState<AvatarCfg>(
    initial.avatar ?? DEFAULT_AVATAR,
  );
  const [tab, setTab] = useState<ItemKind>(TABS[0]);
  const [msg, setMsg] = useState<{ good: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const items = state.items.filter((i) => i.kind === tab);
  const name = (id: string) =>
    (labels.items as Record<string, string>)[id] ?? id;
  const err = (e?: ShopError) =>
    setMsg({ good: false, text: labels.errors[e ?? "generic"] });

  // Trägt der Entwurf Teile, die man noch nicht besitzt?
  const preview = useMemo(
    () => AVATAR_BUILDER && AVATAR_KINDS.some((k) => !canUse(state, draft[k])),
    [state, draft],
  );
  const saved = JSON.stringify(state.avatar) === JSON.stringify(draft);

  function buy(id: string) {
    start(async () => {
      const r = await buyItem(id);
      if (!r.ok) return err(r.error);
      setState((s) => ({
        ...s,
        coins: r.coins,
        owned: id === "freeze" ? s.owned : [...s.owned, id],
        freezes: id === "freeze" ? s.freezes + 1 : s.freezes,
      }));
      setMsg({ good: true, text: `✓ ${name(id)}` });
      router.refresh();
    });
  }
  function save(cfg: AvatarCfg | null) {
    start(async () => {
      const r = await saveAvatar(cfg);
      if (!r.ok) return err(r.error);
      setState((s) => ({ ...s, avatar: cfg }));
      if (cfg === null) setDraft(DEFAULT_AVATAR);
      setMsg({ good: true, text: labels.saved });
      router.refresh();
    });
  }
  // Hintergrund oder Namensfarbe benutzen (sofort gespeichert)
  function banner(id: string, kind: "banner" | "namecolor" = "banner") {
    start(async () => {
      const r = kind === "banner" ? await equipBanner(id) : await equipNameColor(id);
      if (!r.ok) return err(r.error);
      setState((s) => (kind === "banner" ? { ...s, banner: id } : { ...s, name_color: id }));
      router.refresh();
    });
  }
  const equipKind = tab === "namecolor" ? "namecolor" : "banner";
  const equipped = tab === "namecolor" ? (state.name_color ?? "none") : state.banner;

  const bg = bannerStyle(state.banner);
  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Vorschau */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div
            className="h-20"
            style={{ background: bg ?? "var(--c-surface-2)" }}
          />
          <div className="-mt-12 flex flex-col items-center px-4 pb-4">
            <span
              className="overflow-hidden rounded-full border-4 border-surface shadow-lg"
              data-testid="avatar-preview"
            >
              {AVATAR_BUILDER ? (
                <GameAvatar cfg={draft} size={132} />
              ) : (
                <Avatar
                  url={photoUrl}
                  name={username}
                  size={132}
                  className="border-0"
                />
              )}
            </span>
            <p className="mt-2 text-lg">
              <PlayerName name={username} color={state.name_color} />
            </p>
            <p
              className="mt-3 rounded-full bg-amber-400/20 px-4 py-1 text-sm font-black text-amber-700 dark:text-amber-300"
              data-testid="coins"
            >
              🪙 {labels.coins.replace("{n}", String(state.coins))}
            </p>
            {preview && (
              <p className="mt-2 text-center text-xs font-semibold text-orange-600 dark:text-orange-300">
                {labels.preview}
              </p>
            )}
            {AVATAR_BUILDER && (
              <button
                type="button"
                disabled={pending || preview || saved}
                onClick={() => save(draft)}
                className="mt-3 h-11 w-full rounded-full bg-accent text-sm font-black text-white hover:bg-accent-hover disabled:opacity-50"
              >
                {saved && !preview ? `✓ ${labels.saved}` : labels.save}
              </button>
            )}
            {AVATAR_BUILDER && state.avatar && (
              <button
                type="button"
                disabled={pending}
                onClick={() => save(null)}
                className="mt-2 text-xs font-bold text-muted hover:text-foreground"
              >
                {labels.usePhoto}
              </button>
            )}
            {msg && (
              <p
                className={cn(
                  "mt-2 text-center text-sm font-bold",
                  msg.good ? "text-success" : "text-red-600 dark:text-red-300",
                )}
              >
                {msg.text}
              </p>
            )}
            {AVATAR_BUILDER && (
              <p className="mt-3 text-center text-xs text-subtle">
                {labels.onlyGames}
              </p>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">{labels.howEarn}</p>
        <p className="mt-1 text-xs text-subtle">🛡️ {labels.noRealMoney}</p>
      </div>

      <div className="min-w-0">
        {/* Farben (alle kostenlos) */}
        {AVATAR_BUILDER && (
          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
            <Swatches
              label={labels.colors.skin}
              colors={SKINS}
              value={draft.skin}
              onPick={(v) => setDraft({ ...draft, skin: v })}
            />
            <Swatches
              label={labels.colors.hairColor}
              colors={HAIR_COLORS}
              value={draft.hairColor}
              onPick={(v) => setDraft({ ...draft, hairColor: v })}
            />
            <Swatches
              label={labels.colors.bg}
              colors={BGS}
              value={draft.bg}
              onPick={(v) => setDraft({ ...draft, bg: v })}
            />
            <div>
              <p className="mb-1.5 text-xs font-bold text-muted">
                {labels.colors.mouth}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: MOUTHS }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${labels.colors.mouth} ${i + 1}`}
                    onClick={() => setDraft({ ...draft, mouth: i })}
                    className={cn(
                      "overflow-hidden rounded-lg ring-2",
                      draft.mouth === i ? "ring-accent" : "ring-transparent",
                    )}
                  >
                    <GameAvatar cfg={{ ...draft, mouth: i }} size={40} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Reiter */}
        <div
          className={cn(
            "flex gap-1.5 overflow-x-auto pb-1",
            AVATAR_BUILDER && "mt-4",
          )}
          role="tablist"
        >
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "h-9 shrink-0 rounded-full px-4 text-sm font-bold",
                tab === k
                  ? "bg-foreground text-background"
                  : "bg-surface-2 text-muted hover:text-foreground",
              )}
            >
              {labels.tabs[k]}
            </button>
          ))}
        </div>

        {tab === "freeze" ? (
          <div className="mt-3 rounded-2xl border border-border bg-surface p-5">
            <p className="text-4xl">🧊</p>
            <p className="mt-2 text-sm text-muted">{labels.freezeText}</p>
            <p className="mt-2 text-sm font-black">
              {labels.freezeHave.replace("{n}", String(state.freezes))}
            </p>
            {items.map((it) => (
              <button
                key={it.id}
                type="button"
                disabled={
                  pending || state.freezes >= 2 || (it.price ?? 0) > state.coins
                }
                onClick={() => buy(it.id)}
                className="mt-3 h-10 rounded-full bg-sky-500 px-5 text-sm font-black text-white hover:bg-sky-600 disabled:opacity-50"
              >
                {labels.buy.replace("{price}", `🪙 ${it.price}`)}
              </button>
            ))}
          </div>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {tab !== "banner" && tab !== "hair" && tab !== "eyes" && (
              <ItemCard
                title={name("none")}
                active={draft[tab as AvatarKind] === "none"}
                onClick={() => setDraft({ ...draft, [tab]: "none" })}
                picture={
                  <GameAvatar cfg={{ ...draft, [tab]: "none" }} size={88} />
                }
                status={
                  <span className="text-xs font-bold text-subtle">
                    {labels.free}
                  </span>
                }
              />
            )}
            {(tab === "banner" || tab === "namecolor") && (
              <ItemCard
                title={name("none")}
                active={equipped === "none"}
                onClick={() => banner("none", equipKind)}
                picture={
                  tab === "banner" ? (
                    <span className="block h-[88px] w-full rounded-lg bg-surface-3" />
                  ) : (
                    <span className="flex h-[88px] w-full items-center justify-center rounded-lg bg-surface-2 text-lg font-bold">{username}</span>
                  )
                }
                status={
                  <span className="text-xs font-bold text-subtle">
                    {equipped === "none" ? labels.inUse : labels.free}
                  </span>
                }
              />
            )}
            {items.map((it) => {
              const usable = canUse(state, it.id);
              const special = SPECIAL_SOURCE[it.id];
              const levelOk = state.level >= it.min_level || state.admin;
              const isBanner = tab === "banner" || tab === "namecolor";
              const active = isBanner
                ? equipped === it.id
                : draft[tab as AvatarKind] === it.id;
              const status = usable ? (
                isBanner ? (
                  <button
                    type="button"
                    disabled={pending || active}
                    onClick={() => banner(it.id, equipKind)}
                    className="h-8 rounded-full bg-accent px-3 text-xs font-black text-white disabled:bg-surface-3 disabled:text-subtle"
                  >
                    {active ? labels.inUse : labels.useBanner}
                  </button>
                ) : (
                  <span className="text-xs font-bold text-success">
                    {it.price === 0 ? labels.free : `✓ ${labels.owned}`}
                  </span>
                )
              ) : special ? (
                <span className="text-xs font-bold text-amber-600 dark:text-amber-300">
                  {special === "pass" ? labels.passOnly : labels.championOnly}
                </span>
              ) : !levelOk ? (
                <span className="text-xs font-bold text-subtle">
                  🔒 {labels.locked.replace("{level}", String(it.min_level))}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={pending || (it.price ?? 0) > state.coins}
                  onClick={(e) => {
                    e.stopPropagation();
                    buy(it.id);
                  }}
                  className="h-8 rounded-full bg-amber-400 px-3 text-xs font-black text-amber-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  {labels.buy.replace("{price}", `🪙 ${it.price}`)}
                </button>
              );
              return (
                <ItemCard
                  key={it.id}
                  title={name(it.id)}
                  active={active}
                  dim={!usable}
                  onClick={
                    isBanner
                      ? undefined
                      : () => setDraft({ ...draft, [tab]: it.id })
                  }
                  picture={
                    tab === "namecolor" ? (
                      <span className="flex h-[88px] w-full items-center justify-center overflow-hidden rounded-lg bg-surface-2 px-1 text-lg">
                        <PlayerName name={username} color={it.id} className="truncate" />
                      </span>
                    ) : isBanner ? (
                      <span
                        className="block h-[88px] w-full rounded-lg"
                        style={{ background: bannerStyle(it.id) ?? undefined }}
                      />
                    ) : (
                      <GameAvatar cfg={{ ...draft, [tab]: it.id }} size={88} />
                    )
                  }
                  status={status}
                />
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function Swatches({
  label,
  colors,
  value,
  onPick,
}: {
  label: string;
  colors: readonly string[];
  value: number;
  onPick: (v: number) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-muted">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {colors.map((c, i) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${i + 1}`}
            aria-pressed={value === i}
            onClick={() => onPick(i)}
            className={cn(
              "h-8 w-8 rounded-full border border-black/10 ring-2 ring-offset-2 ring-offset-surface",
              value === i ? "ring-accent" : "ring-transparent",
            )}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

function ItemCard({
  title,
  picture,
  status,
  active,
  dim,
  onClick,
}: {
  title: string;
  picture: React.ReactNode;
  status: React.ReactNode;
  active: boolean;
  dim?: boolean;
  onClick?: () => void;
}) {
  return (
    <li
      className={cn(
        "flex flex-col items-center gap-2 rounded-2xl border-2 bg-surface p-3 text-center transition-colors",
        active ? "border-accent" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn(
          "w-full overflow-hidden rounded-xl",
          onClick && "hover:opacity-90",
          dim && "opacity-80",
        )}
      >
        <span className="flex justify-center">{picture}</span>
      </button>
      <p className="w-full truncate text-sm font-bold">{title}</p>
      <div className="flex min-h-8 items-center">{status}</div>
    </li>
  );
}
