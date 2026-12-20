import { Star } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import { mealPlanCharge } from "@/lib/budget";
import { formatCents } from "@/lib/money";
import type { MenuItem, RatingStats } from "@/lib/types";
import { AllergenSummary, DietBadges } from "./dietary";
import { FavouriteButton } from "./food-actions";

export function FoodCard({
  item,
  stats,
  reasons,
  warnings,
  view = "grid",
  showLocation = true,
}: {
  item: MenuItem;
  stats?: RatingStats;
  reasons?: string[];
  warnings?: string[];
  view?: "grid" | "list";
  showLocation?: boolean;
}) {
  const protein = item.nutrition.protein_g;
  const calories = item.nutrition.calories;
  return (
    <article
      className={cn(
        "group relative flex rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary/40",
        view === "grid" ? "flex-col gap-3" : "flex-row items-center gap-4",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug">
            <Link href={`/food/${item.id}`} className="after:absolute after:inset-0 after:rounded-[var(--radius-card)] focus-visible:outline-none">
              {item.name}
            </Link>
          </h3>
          <span className="relative z-10 -mr-1 -mt-1">
            <FavouriteButton id={item.id} name={item.name} locationSlug={item.locationSlug} locationName={item.locationName} />
          </span>
        </div>
        {showLocation && (
          <p className="mt-0.5 truncate text-xs text-muted">
            {item.locationName} · {item.stations[0]}
          </p>
        )}
        <div className="mt-2">
          <DietBadges tags={item.dietaryTags} />
        </div>
        {reasons && reasons.length > 0 && <p className="mt-2 text-xs text-primary">{reasons.slice(0, 2).join(" · ")}</p>}
        {warnings && warnings.length > 0 && <p className="mt-1 text-xs text-warning">{warnings[0]}</p>}
      </div>
      <div className={cn("flex items-end justify-between gap-3", view === "list" && "flex-col items-end")}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {item.nutritionSuspect && <span className="text-warning">Official nutrition looks wrong</span>}
          {!item.nutritionSuspect && protein != null && (
            <span>
              <strong className="text-text tabular-nums">{Math.round(protein)}g</strong> protein
            </span>
          )}
          {!item.nutritionSuspect && calories != null && (
            <span className="cal">
              <strong className="text-text tabular-nums">{Math.round(calories)}</strong> kcal
            </span>
          )}
          {stats && stats.reviewCount > 0 && stats.avgOverall != null && (
            <span className="inline-flex items-center gap-0.5">
              <Star className="h-3.5 w-3.5 fill-accent text-accent" aria-hidden />
              <strong className="text-text">{stats.avgOverall.toFixed(1)}</strong> ({stats.reviewCount})
            </span>
          )}
        </div>
        <span className="flex flex-col items-end leading-tight">
          <span className={cn("font-display text-lg font-bold tabular-nums", item.priceCents == null && "text-sm font-semibold text-muted")}>
            {item.priceCents == null ? "No price listed" : formatCents(item.priceCents)}
          </span>
          {item.priceCents != null && (
            <span className="mt-0.5 whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-gold" title="Taken from your TouchNet balance with a residence meal plan, tax-free">
              Meal plan {formatCents(mealPlanCharge(item.priceCents))}
            </span>
          )}
        </span>
      </div>
      {view === "grid" && (
        <div className="border-t border-border pt-2">
          <AllergenSummary item={item} />
        </div>
      )}
    </article>
  );
}

export function FoodGrid({ children, view = "grid" }: { children: React.ReactNode; view?: "grid" | "list" }) {
  return <div className={cn(view === "grid" ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-2")}>{children}</div>;
}

export function FoodRail({ children }: { children: React.ReactNode }) {
  return <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [&>*]:w-72 [&>*]:shrink-0 [&>*]:snap-start">{children}</div>;
}
