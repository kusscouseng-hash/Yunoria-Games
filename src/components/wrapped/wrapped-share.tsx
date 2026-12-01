"use client";

import { ShareButton } from "@/components/shop/share-button";
import { shareYearReview } from "@/lib/wrapped-actions";

export function WrappedShare({ year, username, pagePath, labels }: { year: number; username: string; pagePath: string; labels: { share: string; shareText: string; saved: string } }) {
  return (
    <ShareButton
      prepare={() => shareYearReview(year)}
      imagePath={`/api/wrapped/${encodeURIComponent(username)}?year=${year}`}
      pagePath={pagePath}
      text={labels.shareText.replace("{year}", String(year))}
      labels={{ share: labels.share, saved: labels.saved }}
      className="h-12 bg-white px-6 text-base text-violet-700 shadow-lg hover:bg-white/90"
    />
  );
}
