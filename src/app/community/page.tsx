import { Camera, Flame, MessageSquareHeart, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ReviewList } from "@/components/review-list";
import { Card, EmptyState, Notice, PageHeader, SectionHeader } from "@/components/ui";
import { LOCATIONS } from "@/lib/locations";
import { bayesianRating } from "@/lib/ratings";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getPublicSupabase, getRatingStats } from "@/lib/supabase/public";
import { isoDaysAgo } from "@/lib/time";

export const metadata: Metadata = { title: "Community" };
export const revalidate = 120;

export default async function CommunityPage() {
  const configured = isSupabaseConfigured();
  const stats = await getRatingStats();
  const sb = getPublicSupabase();
  const since = isoDaysAgo(14);
  const recent = sb
    ? ((await sb.from("review_feed").select("food_id, food_name, location_slug, overall").gte("created_at", since).limit(1000)).data ?? [])
    : [];

  const trending = new Map<string, { name: string; count: number; sum: number }>();
  for (const r of recent as { food_id: string; food_name: string; overall: number }[]) {
    const t = trending.get(r.food_id) ?? { name: r.food_name, count: 0, sum: 0 };
    t.count++;
    t.sum += r.overall;
    trending.set(r.food_id, t);
  }
  const trendingList = [...trending.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 8);
  const mostReviewed = [...stats.values()].sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 8);
  const locActivity = new Map<string, number>();
  (recent as { location_slug: string }[]).forEach((r) => locActivity.set(r.location_slug, (locActivity.get(r.location_slug) ?? 0) + 1));
  const popularLocs = [...locActivity.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="space-y-8">
      <PageHeader title="Community" subtitle="Honest reviews and real photos from McMaster students." />
      {!configured && (
        <Notice tone="warning" title="Community database not connected">
          Reviews, photos and votes need a Supabase project. See <code>docs/DEPLOYMENT.md</code> to connect one.
        </Notice>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section>
          <SectionHeader title="Latest reviews" />
          {configured ? <ReviewList showFood limit={40} /> : <EmptyState title="No community yet">Once connected, student reviews appear here.</EmptyState>}
        </section>
        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Flame className="h-5 w-5 text-primary" aria-hidden /> Trending this fortnight
            </h2>
            {trendingList.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Not enough recent reviews yet.</p>
            ) : (
              <ol className="mt-2 space-y-2 text-sm">
                {trendingList.map(([id, t]) => (
                  <li key={id} className="flex justify-between gap-2">
                    <Link href={`/food/${id}`} className="truncate hover:underline">{t.name}</Link>
                    <span className="shrink-0 text-muted">{t.count} reviews</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Trophy className="h-5 w-5 text-accent" aria-hidden /> Most reviewed
            </h2>
            {mostReviewed.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No reviews yet.</p>
            ) : (
              <ol className="mt-2 space-y-2 text-sm">
                {mostReviewed.map((s) => (
                  <li key={s.foodId} className="flex justify-between gap-2">
                    <Link href={`/food/${s.foodId}`} className="truncate hover:underline">{s.foodId.replace(/-[0-9a-f]{8}$/, "").replace(/-/g, " ")}</Link>
                    <span className="shrink-0 text-muted">
                      {bayesianRating(s.avgOverall, s.reviewCount)?.toFixed(1)}★ · {s.reviewCount}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <MessageSquareHeart className="h-5 w-5 text-success" aria-hidden /> Popular locations
            </h2>
            {popularLocs.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No recent activity.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {popularLocs.map(([slug, n]) => (
                  <li key={slug} className="flex justify-between">
                    <Link href={`/locations/${slug}`} className="hover:underline">{LOCATIONS.find((l) => l.slug === slug)?.name ?? slug}</Link>
                    <span className="text-muted">{n} reviews</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="flex gap-3 bg-surface-2 p-5 text-sm">
            <Camera className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            <p>
              Share real photos of campus meals from any dish page. Read the <Link href="/guidelines" className="font-semibold text-primary underline">community guidelines</Link> first.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
