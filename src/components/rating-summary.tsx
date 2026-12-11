import Link from "next/link";

import { bayesianRating } from "@/lib/ratings";
import type { RatingStats } from "@/lib/types";
import { Stars } from "./stars";
import { Card, buttonClass } from "./ui";

export function RatingSummary({ stats, foodId }: { stats?: RatingStats; foodId: string }) {
  if (!stats || stats.reviewCount === 0 || stats.avgOverall == null) {
    return (
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">Ratings</h2>
        <p className="mt-2 text-sm text-muted">No reviews yet. Be the first to tell other students what it&apos;s like.</p>
        <Link href={`/review/new?food=${foodId}`} className={`${buttonClass("primary", "sm")} mt-3`}>
          Write the first review
        </Link>
      </Card>
    );
  }
  const max = Math.max(...stats.distribution, 1);
  const weighted = bayesianRating(stats.avgOverall, stats.reviewCount);
  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold">Ratings</h2>
      <div className="mt-2 flex items-center gap-3">
        <span className="font-display text-4xl font-extrabold">{stats.avgOverall.toFixed(1)}</span>
        <div>
          <Stars value={stats.avgOverall} size="md" />
          <p className="text-xs text-muted">
            {stats.reviewCount} review{stats.reviewCount === 1 ? "" : "s"}
            {weighted != null && ` · ranking score ${weighted.toFixed(2)}`}
          </p>
        </div>
      </div>
      <ul className="mt-3 space-y-1" aria-label="Rating distribution">
        {[5, 4, 3, 2, 1].map((s) => (
          <li key={s} className="flex items-center gap-2 text-xs">
            <span className="w-3 text-muted">{s}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${(stats.distribution[s - 1] / max) * 100}%` }} />
            </span>
            <span className="w-6 text-right tabular-nums text-muted">{stats.distribution[s - 1]}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
        {(
          [
            ["Taste", stats.avgTaste],
            ["Portion", stats.avgPortion],
            ["Value", stats.avgValue],
          ] as const
        ).map(([l, v]) => (
          <div key={l} className="rounded-xl bg-surface-2 p-2">
            <dt className="text-muted">{l}</dt>
            <dd className="font-display text-lg font-bold">{v != null ? v.toFixed(1) : "–"}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
