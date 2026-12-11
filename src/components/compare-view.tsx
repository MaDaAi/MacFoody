"use client";

import { GitCompareArrows, Save, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { proteinPerDollar } from "@/lib/filters";
import { formatCents } from "@/lib/money";
import { setStore, toggleCompare, uid, useHydrated, useStore } from "@/lib/store";
import type { MenuItem, RatingStats } from "@/lib/types";
import { DIET_LABELS } from "./dietary";
import { Button, EmptyState, Skeleton, buttonClass } from "./ui";

type Row = { label: string; get: (i: MenuItem, s?: RatingStats) => number | null; fmt: (v: number) => string; better?: "high" | "low"; className?: string };

const ROWS: Row[] = [
  { label: "Price", get: (i) => i.priceCents, fmt: (v) => formatCents(v), better: "low" },
  { label: "Calories", get: (i) => i.nutrition.calories ?? null, fmt: (v) => `${Math.round(v)} kcal`, className: "cal" },
  { label: "Protein", get: (i) => i.nutrition.protein_g ?? null, fmt: (v) => `${Math.round(v * 10) / 10} g` },
  { label: "Carbohydrates", get: (i) => i.nutrition.carbohydrate_g ?? null, fmt: (v) => `${Math.round(v * 10) / 10} g` },
  { label: "Fat", get: (i) => i.nutrition.fat_g ?? null, fmt: (v) => `${Math.round(v * 10) / 10} g` },
  { label: "Fibre", get: (i) => i.nutrition.fibre_g ?? null, fmt: (v) => `${Math.round(v * 10) / 10} g` },
  { label: "Sodium", get: (i) => i.nutrition.sodium_mg ?? null, fmt: (v) => `${Math.round(v)} mg` },
  { label: "Protein per dollar", get: (i) => proteinPerDollar(i), fmt: (v) => `${v.toFixed(1)} g/$`, better: "high" },
  { label: "Community rating", get: (_i, s) => s?.avgOverall ?? null, fmt: (v) => `${v.toFixed(1)}★`, better: "high" },
  { label: "Portion rating", get: (_i, s) => s?.avgPortion ?? null, fmt: (v) => `${v.toFixed(1)}★`, better: "high" },
  { label: "Value rating", get: (_i, s) => s?.avgValue ?? null, fmt: (v) => `${v.toFixed(1)}★`, better: "high" },
];

export function CompareView() {
  const store = useStore();
  const hydrated = useHydrated();
  const ids = store.compareTray;
  const key = ids.join(",");
  const [items, setItems] = useState<{ id: string; item: MenuItem | null }[] | null>(null);
  const [stats, setStats] = useState<Record<string, RatingStats>>({});

  useEffect(() => {
    if (!hydrated || !key) return;
    fetch(`/api/items?ids=${key}`)
      .then((r) => r.json())
      .then((d: { items: { id: string; item: MenuItem | null; stats: RatingStats | null }[] }) => {
        setItems(d.items);
        setStats(Object.fromEntries(d.items.filter((x) => x.stats).map((x) => [x.id, x.stats!])));
      })
      .catch(() => setItems([]));
  }, [hydrated, key]);

  if (!hydrated || (key && items == null)) return <Skeleton className="h-72 w-full" />;
  const list = key ? (items ?? []).filter((x) => ids.includes(x.id) && x.item).map((x) => x.item!) : [];

  const saved = (
    <>
      {store.comparisons.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-display text-lg font-bold">Saved comparisons</h2>
          <ul className="space-y-1 text-sm">
            {store.comparisons.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <button type="button" className="text-primary hover:underline" onClick={() => setStore((s) => ({ ...s, compareTray: c.ids }))}>
                  {c.name}
                </button>
                <button type="button" aria-label={`Delete ${c.name}`} className="text-muted hover:text-danger" onClick={() => setStore((s) => ({ ...s, comparisons: s.comparisons.filter((x) => x.id !== c.id) }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );

  if (list.length < 2) {
    return (
      <>
        <EmptyState icon={<GitCompareArrows className="h-8 w-8" />} title={list.length ? "Add one more dish" : "Pick dishes to compare"} action={<Link href="/search" className={buttonClass()}>Browse dishes</Link>}>
          Use the <strong>Compare</strong> button on any dish page. You can compare up to four.
        </EmptyState>
        {saved}
      </>
    );
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const name = prompt("Name this comparison", list.map((i) => i.name).join(" vs ").slice(0, 60));
            if (name) setStore((s) => ({ ...s, comparisons: [...s.comparisons, { id: uid(), name: name.slice(0, 80), ids }].slice(-20) }));
          }}
        >
          <Save className="h-4 w-4" aria-hidden /> Save comparison
        </Button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">Side-by-side comparison</caption>
          <thead>
            <tr>
              <th scope="col" className="w-40 p-3 text-left text-xs text-muted">
                Dish
              </th>
              {list.map((i) => (
                <th key={i.id} scope="col" className="p-3 text-left align-top">
                  <Link href={`/food/${i.id}`} className="font-semibold hover:underline">
                    {i.name}
                  </Link>
                  <span className="block text-xs font-normal text-muted">{i.locationName}</span>
                  <button type="button" onClick={() => toggleCompare(i.id)} className="mt-1 inline-flex items-center gap-1 text-xs font-normal text-muted hover:text-danger">
                    <X className="h-3 w-3" aria-hidden /> Remove
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const vals = list.map((i) => row.get(i, stats[i.id]));
              const known = vals.filter((v): v is number => v != null);
              const max = known.length ? Math.max(...known) : null;
              const min = known.length ? Math.min(...known) : null;
              const differs = known.length > 1 && max !== min;
              return (
                <tr key={row.label} className={cn("border-t border-border", row.className)}>
                  <th scope="row" className="p-3 text-left font-normal text-muted">
                    {row.label}
                  </th>
                  {vals.map((v, idx) => (
                    <td key={list[idx].id} className={cn("p-3 tabular-nums", differs && v != null && (v === max || v === min) && "font-bold", differs && row.better && v != null && ((row.better === "low" && v === min) || (row.better === "high" && v === max)) && "text-primary")}>
                      {v == null ? <span className="text-muted">—</span> : row.fmt(v)}
                    </td>
                  ))}
                </tr>
              );
            })}
            <tr className="border-t border-border">
              <th scope="row" className="p-3 text-left font-normal text-muted">
                Serving
              </th>
              {list.map((i) => (
                <td key={i.id} className="p-3">
                  {i.servingText ?? i.servingUnit ?? "—"}
                </td>
              ))}
            </tr>
            <tr className="border-t border-border">
              <th scope="row" className="p-3 text-left font-normal text-muted">
                Dietary (official)
              </th>
              {list.map((i) => (
                <td key={i.id} className="p-3">
                  {i.dietaryTags.length ? i.dietaryTags.map((t) => DIET_LABELS[t]).join(", ") : <span className="text-muted">None listed</span>}
                </td>
              ))}
            </tr>
            <tr className="border-t border-border">
              <th scope="row" className="p-3 text-left font-normal text-muted">
                Meal plan
              </th>
              {list.map((i) => (
                <td key={i.id} className="p-3">
                  Basic &amp; Flex
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Bold marks the highest and lowest values. No dish is declared &quot;healthier&quot; or &quot;better&quot;; that depends on your needs.</p>
      {saved}
    </>
  );
}
