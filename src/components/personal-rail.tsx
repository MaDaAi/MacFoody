"use client";

import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useHydrated, useStore } from "@/lib/store";
import { campusToday } from "@/lib/time";
import { remainingToday } from "@/lib/tracker";
import type { MenuItem, RatingStats } from "@/lib/types";
import { FoodCard, FoodRail } from "./food-card";
import { SectionHeader, Skeleton } from "./ui";

interface Rec {
  item: MenuItem;
  reasons: string[];
  warnings: string[];
  stats: RatingStats | null;
}

/** Preferences travel in the request body so they never appear in URLs or request logs. */
function postRecommend(body: Record<string, unknown>) {
  return fetch("/api/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export function PersonalRail() {
  const store = useStore();
  const hydrated = useHydrated();
  const { prefs } = store;
  const [recs, setRecs] = useState<Rec[] | null>(null);
  const [budgetRecs, setBudgetRecs] = useState<Rec[] | null>(null);
  const budgetLeft = hydrated ? remainingToday(store, campusToday()) : null;

  const favs = Object.keys(store.favourites);
  const body = {
    diet: prefs.diets,
    notdiet: prefs.excludeDiets,
    no: prefs.excludeAllergens,
    strict: prefs.strict,
    protein: prefs.proteinFocus,
    fav: favs.slice(0, 200),
    favloc: prefs.favouriteLocations,
  };
  const personalised = body.diet.length + body.notdiet.length + body.no.length + body.fav.length + body.favloc.length > 0 || body.strict || body.protein;
  const key = JSON.stringify(body);

  useEffect(() => {
    if (!hydrated || !personalised) return;
    let cancelled = false;
    postRecommend({ ...JSON.parse(key), cat: "for_you" })
      .then((r) => r.json())
      .then((d) => !cancelled && setRecs(d.recommendations))
      .catch(() => !cancelled && setRecs([]));
    return () => {
      cancelled = true;
    };
  }, [hydrated, key, personalised]);

  useEffect(() => {
    if (!hydrated || budgetLeft == null || budgetLeft <= 0) return;
    let cancelled = false;
    postRecommend({ ...JSON.parse(key), cat: "within_budget", budget: Math.max(0, Math.round(budgetLeft)) })
      .then((r) => r.json())
      .then((d) => !cancelled && setBudgetRecs(d.recommendations))
      .catch(() => !cancelled && setBudgetRecs([]));
    return () => {
      cancelled = true;
    };
  }, [hydrated, key, budgetLeft]);

  if (!hydrated) return null;
  if (!personalised) {
    return (
      <Link href="/settings/dietary" className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-surface p-4 text-sm hover:border-primary">
        <SlidersHorizontal className="h-5 w-5 text-primary" aria-hidden />
        <span>
          <strong>Set your dietary profile</strong> to get personalised picks that always respect your restrictions.
        </span>
      </Link>
    );
  }
  return (
    <>
      <section>
        <SectionHeader title="Picked for you" subtitle="Based on your dietary profile and favourites" href="/settings/dietary" linkLabel="Edit profile" />
        {recs == null ? (
          <div className="flex gap-3 overflow-hidden">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-44 w-72 shrink-0" />
            ))}
          </div>
        ) : recs.length === 0 ? (
          <p className="text-sm text-muted">Nothing on today&apos;s menu matches your profile yet.</p>
        ) : (
          <FoodRail>
            {recs.map((r) => (
              <FoodCard key={r.item.id} item={r.item} stats={r.stats ?? undefined} reasons={r.reasons} warnings={r.warnings} />
            ))}
          </FoodRail>
        )}
      </section>
      {budgetRecs && budgetRecs.length > 0 && budgetLeft != null && (
        <section>
          <SectionHeader title="Within today's budget" subtitle={`You have $${(budgetLeft / 100).toFixed(2)} left for today`} href="/tracker" linkLabel="Tracker" />
          <FoodRail>
            {budgetRecs.map((r) => (
              <FoodCard key={r.item.id} item={r.item} stats={r.stats ?? undefined} reasons={r.reasons} warnings={r.warnings} />
            ))}
          </FoodRail>
        </section>
      )}
    </>
  );
}
