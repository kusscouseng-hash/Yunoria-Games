"use client";

import { useState, useTransition } from "react";
import { profileFriendAction } from "@/lib/friends/actions";
import { cn } from "@/lib/cn";

type Status = "none" | "pending_out" | "pending_in" | "friends";

/** Knopf auf dem Profil: hinzufügen / angefragt / annehmen / befreundet */
export function FriendButton({ username, status, labels }: { username: string; status: Status; labels: { profileAdd: string; profilePendingOut: string; profilePendingIn: string; profileFriends: string } }) {
  const [s, setS] = useState<Status>(status);
  const [pending, start] = useTransition();
  const text = { none: labels.profileAdd, pending_out: labels.profilePendingOut, pending_in: labels.profilePendingIn, friends: labels.profileFriends }[s];
  const clickable = s === "none" || s === "pending_in";
  return (
    <button
      type="button"
      disabled={!clickable || pending}
      onClick={() =>
        start(async () => {
          const r = await profileFriendAction(username);
          if (r === "accepted" || r === "already") setS("friends");
          else if (r === "sent") setS("pending_out");
        })
      }
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-black transition-colors",
        clickable ? "bg-accent text-white hover:bg-accent-hover" : "bg-surface-2 text-muted",
      )}
    >
      {s === "none" ? "＋ " : ""}
      {text}
    </button>
  );
}
