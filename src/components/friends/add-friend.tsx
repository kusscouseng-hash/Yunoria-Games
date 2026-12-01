"use client";

import { useState, useTransition } from "react";
import { sendFriendRequest, type FriendResult } from "@/lib/friends/actions";
import { cn } from "@/lib/cn";

/** Freund per Benutzername hinzufügen */
export function AddFriend({ labels }: { labels: { addPlaceholder: string; addButton: string; msgs: Record<FriendResult, string> } }) {
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<FriendResult | null>(null);
  const [pending, start] = useTransition();
  const good = msg === "sent" || msg === "accepted";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await sendFriendRequest(name);
          setMsg(r);
          if (r === "sent" || r === "accepted") setName("");
        });
      }}
    >
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={labels.addPlaceholder}
          aria-label={labels.addPlaceholder}
          maxLength={40}
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-full border border-border bg-surface-2 px-4 text-sm outline-none focus:border-accent"
        />
        <button type="submit" disabled={pending || !name.trim()} className="h-11 shrink-0 rounded-full bg-accent px-5 text-sm font-black text-white hover:bg-accent-hover disabled:opacity-60">
          {labels.addButton}
        </button>
      </div>
      {msg && <p className={cn("mt-1.5 text-sm font-semibold", good ? "text-success" : "text-red-600 dark:text-red-300")}>{labels.msgs[msg]}</p>}
    </form>
  );
}
