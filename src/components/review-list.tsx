"use client";

import { BadgeCheck, Pencil, ThumbsUp, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { wilsonLowerBound } from "@/lib/ratings";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { photoUrl, useAuth } from "@/lib/supabase/use-auth";
import { relativeTime } from "@/lib/time";
import { ReportButton } from "./report-button";
import { Stars } from "./stars";
import { Card, EmptyState, Skeleton, buttonClass } from "./ui";

export interface FeedReview {
  id: string;
  food_id: string;
  food_name: string;
  location_slug: string;
  overall: number;
  taste: number | null;
  portion: number | null;
  value: number | null;
  body: string | null;
  visited_on: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
  username: string;
  display_name: string | null;
  verified_student: boolean;
  helpful_count: number;
  vote_count: number;
  photos: { id: string; path: string; w: number | null; h: number | null }[];
}

type Sort = "helpful" | "recent";

export function ReviewList({ foodId, userId, limit = 30, showFood = false }: { foodId?: string; userId?: string; limit?: number; showFood?: boolean }) {
  const sb = getBrowserSupabase();
  const { user } = useAuth();
  const [reviews, setReviews] = useState<FeedReview[] | null>(null);
  const [myVotes, setMyVotes] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<Sort>(foodId ? "helpful" : "recent");
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();

  useEffect(() => {
    if (!sb) return;
    let cancelled = false;
    let q = sb.from("review_feed").select("*").order("created_at", { ascending: false }).limit(limit);
    if (foodId) q = q.eq("food_id", foodId);
    if (userId) q = q.eq("user_id", userId);
    q.then(({ data, error: err }) => {
      if (cancelled) return;
      if (err) setError("Couldn't load reviews right now.");
      setReviews(err ? [] : ((data as FeedReview[]) ?? []));
    });
    return () => {
      cancelled = true;
    };
  }, [sb, foodId, userId, limit]);

  useEffect(() => {
    if (!sb || !user || !reviews?.length) return;
    sb.from("review_votes")
      .select("review_id")
      .eq("user_id", user.id)
      .in("review_id", reviews.map((r) => r.id))
      .then(({ data }) => setMyVotes(new Set((data ?? []).map((v: { review_id: string }) => v.review_id))));
  }, [sb, user, reviews]);

  if (!sb) {
    return <p className="text-sm text-muted">Community reviews aren&apos;t connected on this copy of MacFoody.</p>;
  }
  if (reviews == null) return <Skeleton className="h-32 w-full" />;
  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (reviews.length === 0) {
    return (
      <EmptyState title="No reviews yet" action={foodId ? <Link href={`/review/new?food=${foodId}`} className={buttonClass("primary", "sm")}>Write a review</Link> : undefined}>
        Reviews come only from students. We never generate or import fake ones.
      </EmptyState>
    );
  }

  const sorted =
    sort === "helpful"
      ? [...reviews].sort((a, b) => wilsonLowerBound(b.helpful_count, b.vote_count) - wilsonLowerBound(a.helpful_count, a.vote_count) || b.created_at.localeCompare(a.created_at))
      : reviews;

  async function vote(r: FeedReview) {
    if (!sb || !user) {
      router.push("/auth");
      return;
    }
    const has = myVotes.has(r.id);
    const { error: err } = has
      ? await sb.from("review_votes").delete().eq("review_id", r.id).eq("user_id", user.id)
      : await sb.from("review_votes").insert({ review_id: r.id, helpful: true });
    if (!err) {
      setMyVotes((s) => {
        const n = new Set(s);
        if (has) n.delete(r.id);
        else n.add(r.id);
        return n;
      });
      setReviews((list) => list!.map((x) => (x.id === r.id ? { ...x, helpful_count: x.helpful_count + (has ? -1 : 1), vote_count: x.vote_count + (has ? -1 : 1) } : x)));
    }
  }

  async function remove(r: FeedReview) {
    if (!sb || !confirm("Delete your review? This can't be undone.")) return;
    const paths = r.photos.map((p) => p.path);
    if (paths.length) await sb.storage.from("review-photos").remove(paths);
    const { error: err } = await sb.from("reviews").delete().eq("id", r.id);
    if (!err) setReviews((list) => list!.filter((x) => x.id !== r.id));
  }

  return (
    <div className="space-y-3">
      {foodId && (
        <div role="group" aria-label="Sort reviews" className="flex gap-2 text-sm">
          {(["helpful", "recent"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => setSort(s)} className={cn("rounded-full px-3 py-1", sort === s ? "bg-primary-soft font-semibold text-primary" : "text-muted")}>
              {s === "helpful" ? "Most helpful" : "Most recent"}
            </button>
          ))}
        </div>
      )}
      {sorted.map((r) => (
        <Card key={r.id} className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm">
              <Link href={`/u/${r.username}`} className="font-semibold hover:underline">
                {r.display_name ?? r.username}
              </Link>
              {r.verified_student && (
                <span className="inline-flex items-center gap-0.5 text-xs text-success" title="Signed in with an @mcmaster.ca email">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Student
                </span>
              )}
              <span className="text-xs text-muted">· {relativeTime(r.created_at)}</span>
            </div>
            <Stars value={r.overall} />
          </div>
          {showFood && (
            <Link href={`/food/${r.food_id}`} className="mt-1 block text-sm font-semibold text-primary hover:underline">
              {r.food_name}
            </Link>
          )}
          {(r.taste || r.portion || r.value) && (
            <p className="mt-1 flex gap-3 text-xs text-muted">
              {r.taste && <span>Taste {r.taste}/5</span>}
              {r.portion && <span>Portion {r.portion}/5</span>}
              {r.value && <span>Value {r.value}/5</span>}
            </p>
          )}
          {r.body && <p className="mt-2 whitespace-pre-line text-sm">{r.body}</p>}
          {r.photos.length > 0 && (
            <ul className="mt-3 flex gap-2 overflow-x-auto" aria-label="Photos">
              {r.photos.map((p) => (
                <li key={p.id} className="shrink-0">
                  <a href={photoUrl(p.path)} target="_blank" rel="noopener noreferrer">
                    <Image src={photoUrl(p.path)} alt={`Photo of ${r.food_name} by ${r.username}`} width={160} height={120} className="h-28 w-36 rounded-xl object-cover" unoptimized />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <button type="button" onClick={() => vote(r)} disabled={user?.id === r.user_id} aria-pressed={myVotes.has(r.id)} className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1", myVotes.has(r.id) ? "border-primary text-primary" : "border-border text-muted", "disabled:opacity-50")}>
              <ThumbsUp className="h-3.5 w-3.5" aria-hidden /> Helpful ({r.helpful_count})
            </button>
            {user?.id === r.user_id ? (
              <>
                <Link href={`/review/new?food=${r.food_id}`} className="inline-flex items-center gap-1 text-muted hover:text-text">
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </Link>
                <button type="button" onClick={() => remove(r)} className="inline-flex items-center gap-1 text-muted hover:text-danger">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                </button>
              </>
            ) : (
              <ReportButton targetType="review" targetId={r.id} label="Report" compact kinds={["abuse", "spam", "copyright", "other"]} />
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
