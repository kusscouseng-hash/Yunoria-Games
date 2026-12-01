"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimReferralRewards } from "@/lib/referrals/actions";

export function InviteClaim({ xp, labels }: { xp: number; labels: { claim: string; claimedMsg: string } }) {
  const router = useRouter();
  const [got, setGot] = useState<number | null>(null);
  const [pending, start] = useTransition();
  if (got !== null) return <p className="text-sm font-black text-success">✓ {labels.claimedMsg.replace("{xp}", String(got))}</p>;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await claimReferralRewards();
          if (r) {
            setGot(r.xp);
            router.refresh();
          }
        })
      }
      className="h-10 animate-pulse rounded-xl bg-accent px-5 text-sm font-black text-white hover:scale-105 hover:animate-none"
    >
      {labels.claim.replace("{xp}", String(xp))}
    </button>
  );
}
