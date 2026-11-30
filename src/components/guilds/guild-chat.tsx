"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/community/avatar";
import { deleteGuildMessage, fetchGuildChat, reportGuildMessage, sendGuildMessage, type ChatError, type ChatMessage } from "@/lib/guilds/chat-actions";
import { cn } from "@/lib/cn";

type Labels = {
  title: string;
  placeholder: string;
  send: string;
  rules: string;
  empty: string;
  report: string;
  reported: string;
  delete: string;
  errors: Record<ChatError, string>;
};

/**
 * Gruppen-Chat: nur Text. Holt neue Nachrichten alle paar Sekunden (solange der Tab sichtbar ist).
 * Prüfungen (Links, Kontaktdaten, Schimpfwörter, Tempo) macht die Datenbank.
 */
export function GuildChat({ initial, myId, canModerate, locale, labels }: { initial: ChatMessage[]; myId: string; canModerate: boolean; locale: string; labels: Labels }) {
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<ChatError | null>(null);
  const [reported, setReported] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const list = useRef<HTMLDivElement>(null);
  const lastId = msgs.length ? msgs[msgs.length - 1].id : 0;
  const lastRef = useRef(lastId);
  useEffect(() => {
    lastRef.current = lastId;
  }, [lastId]);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });

  // Neue Nachrichten abholen; jede halbe Minute einmal komplett (gelöschte verschwinden)
  useEffect(() => {
    let n = 0;
    const tick = async () => {
      if (document.hidden) return;
      n++;
      if (n % 8 === 0) {
        const all = await fetchGuildChat(0);
        if (all) setMsgs(all);
        return;
      }
      const fresh = await fetchGuildChat(lastRef.current);
      if (fresh?.length) setMsgs((m) => [...m, ...fresh.filter((f) => !m.some((x) => x.id === f.id))].slice(-200));
    };
    const id = window.setInterval(tick, 4000);
    return () => window.clearInterval(id);
  }, []);

  // Bei neuen Nachrichten nach unten scrollen
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return setError("empty");
    start(async () => {
      const r = await sendGuildMessage(body);
      if (!r.ok) return setError(r.error);
      setError(null);
      setText("");
      const fresh = (await fetchGuildChat(lastRef.current)) ?? [];
      setMsgs((m) => [...m, ...fresh.filter((f) => !m.some((x) => x.id === f.id))].slice(-200));
    });
  }

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface">
      <h2 className="border-b border-border px-5 py-3 text-lg font-black">💬 {labels.title}</h2>
      <div ref={list} className="flex h-80 flex-col gap-2 overflow-y-auto px-4 py-3" aria-live="polite">
        {msgs.length === 0 && <p className="m-auto text-sm text-muted">{labels.empty}</p>}
        {msgs.map((m) => {
          const mine = m.user_id === myId;
          return (
            <div key={m.id} className={cn("group flex max-w-[85%] items-end gap-2", mine && "flex-row-reverse self-end")}>
              {!mine && <Avatar url={m.avatar_url} name={m.username} size={28} />}
              <div className={cn("rounded-2xl px-3 py-2 text-sm", mine ? "rounded-br-sm bg-accent text-white" : "rounded-bl-sm bg-surface-2")}>
                {!mine && <p className="text-[11px] font-black text-accent-hover">{m.username}</p>}
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={cn("mt-0.5 flex gap-2 text-[10px]", mine ? "justify-end text-white/70" : "text-subtle")}>
                  <time dateTime={m.created_at}>{time.format(new Date(m.created_at))}</time>
                  {!mine &&
                    (reported.has(m.id) ? (
                      <span>· {labels.reported}</span>
                    ) : (
                      <button
                        type="button"
                        className="underline-offset-2 hover:underline"
                        onClick={async () => {
                          if (await reportGuildMessage(m.id)) setReported((s) => new Set(s).add(m.id));
                        }}
                      >
                        · {labels.report}
                      </button>
                    ))}
                  {(mine || canModerate) && (
                    <button
                      type="button"
                      className="underline-offset-2 hover:underline"
                      onClick={async () => {
                        if (await deleteGuildMessage(m.id)) setMsgs((l) => l.filter((x) => x.id !== m.id));
                      }}
                    >
                      · {labels.delete}
                    </button>
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <form onSubmit={send} className="border-t border-border p-3">
        <p className="mb-2 rounded-lg bg-amber-400/15 px-3 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">🛡️ {labels.rules}</p>
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            maxLength={300}
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-full border border-border bg-surface-2 px-4 text-sm outline-none focus:border-accent"
          />
          <button type="submit" disabled={pending} className="h-11 shrink-0 rounded-full bg-accent px-5 text-sm font-black text-white hover:bg-accent-hover disabled:opacity-60">
            {labels.send}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-300">
            {labels.errors[error]}
          </p>
        )}
      </form>
    </section>
  );
}
