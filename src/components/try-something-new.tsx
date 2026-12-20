"use client";

import { useEffect, useState } from "react";

import { useHydrated, useStore } from "@/lib/store";
import type { MenuItem, RatingStats } from "@/lib/types";
import { FoodCard, FoodRail } from "./food-card";
import { SectionHeader, Skeleton } from "./ui";

interface Rec {
  item: MenuItem;
  reasons: string[];
  warnings: string[];
  stats: RatingStats | null;
}

/**
 * "Try something new": dishes from today's menu the user hasn't logged, bought or favourited,
 * in an order that reshuffles every day. Diet and allergen settings still apply. The list of
 * tried dishes goes in the POST body and is never stored on the server.
 */
export function TrySomethingNew() {
  const store = useStore();
  const hydrated = useHydrated();
  const { prefs } = store;
  const [recs, setRecs] = useState<Rec[] | null>(null);

  const tried = new Set<string>(Object.keys(store.favourites));
  for (const d of store.diary) if (d.foodId) tried.add(d.foodId);
  for (const t of store.transactions) for (const i of t.items) if (i.foodId) tried.add(i.foodId);
  const key = JSON.stringify({
    diet: prefs.diets,
    notdiet: prefs.excludeDiets,
    no: prefs.excludeAllergens,
    strict: prefs.strict,
    tried: [...tried].slice(-300),
  });

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    fetch("/api/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...JSON.parse(key), cat: "new_to_try" }) })
      .then((r) => r.json())
      .then((d) => !cancelled && setRecs(d.recommendations ?? []))
      .catch(() => !cancelled && setRecs([]));
    return () => {
      cancelled = true;
    };
  }, [hydrated, key]);

  if (!hydrated || (recs != null && recs.length === 0)) return null;
  return (
    <section>
      <SectionHeader title="Try something new" />
      {recs == null ? (
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 w-72 shrink-0" />
          ))}
        </div>
      ) : (
        <FoodRail>
          {recs.map((r) => (
            <FoodCard key={r.item.id} item={r.item} stats={r.stats ?? undefined} reasons={r.reasons} warnings={r.warnings} />
          ))}
        </FoodRail>
      )}
    </section>
  );
}
