import type { Dictionary } from "@/i18n/dictionaries/en";
import { withLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { levelFromXp } from "@/lib/levels";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/community/avatar";
import { Icon } from "@/components/ui/icon";
import { InviteClaim } from "./invite-claim";
import { InviteLink } from "./invite-link";

/** Konto: eigener Einladungslink, Liste der Eingeladenen, Belohnungen abholen */
export async function InviteCard({ username, locale, dict }: { username: string; locale: Locale; dict: Dictionary }) {
  const t = dict.invite;
  const { data, error } = await (await createClient()).rpc("my_referrals");
  if (error) return null; // Migration G18 fehlt → Karte weglassen
  const rows = data ?? [];
  const ready = rows.filter((r) => r.ready).length;
  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5">
      <h2 className="flex items-center gap-2 text-lg font-black">
        <Icon name="friends" size={24} /> {t.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{t.text}</p>
      <div className="mt-3">
        <InviteLink path={`${withLocale(locale, "/")}?ref=${encodeURIComponent(username)}`} labels={t} />
      </div>
      <p className="mt-2 text-xs text-subtle">🛡️ {t.safety}</p>
      {ready > 0 && (
        <div className="mt-3">
          <InviteClaim xp={Math.min(ready, 10) * 50} labels={t} />
        </div>
      )}
      <h3 className="mt-4 text-sm font-bold text-muted">{t.list}</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-subtle">{t.none}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1.5">
          {rows.map((r) => (
            <li key={r.username} className="flex items-center gap-3 rounded-xl bg-surface-2 p-2">
              <Avatar url={r.avatar_url} name={r.username} size={28} />
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{r.username}</span>
              <span className={cn("text-xs font-semibold", r.rewarded || r.ready ? "text-success" : "text-subtle")}>
                {r.rewarded ? `✓ ${t.rewarded}` : r.ready ? t.ready : t.waiting.replace("{level}", String(Math.min(9, levelFromXp(r.xp).level)))}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-subtle">{t.limit}</p>
    </section>
  );
}
