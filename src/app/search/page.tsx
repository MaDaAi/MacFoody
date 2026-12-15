import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ALLERGY_DISCLAIMER } from "@/components/dietary";
import { FilterPanel } from "@/components/filter-panel";
import { FoodCard, FoodGrid } from "@/components/food-card";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { ViewToggle } from "@/components/view-toggle";
import { getAvailableDates, getDayHours, getMenuDay } from "@/lib/data";
import { applyFilters, specFromParams, type FilterSpec } from "@/lib/filters";
import { openStateNow } from "@/lib/hours";
import { BUILDINGS, LOCATIONS, distanceMetres } from "@/lib/locations";
import { parseQuery } from "@/lib/query-parser";
import { getRatingStats } from "@/lib/supabase/public";
import { addDays, campusToday, formatDateLabel } from "@/lib/time";

export const metadata: Metadata = { title: "Search today's menu" };

const PAGE_SIZE = 30;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function mergeSpec(explicit: FilterSpec, parsed: FilterSpec): FilterSpec {
  const pick = <T,>(a: T[] | undefined, b: T[] | undefined) => [...new Set([...(a ?? []), ...(b ?? [])])];
  return {
    ...parsed,
    ...Object.fromEntries(Object.entries(explicit).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0))),
    q: parsed.q,
    diets: pick(explicit.diets, parsed.diets),
    excludeDiets: pick(explicit.excludeDiets, parsed.excludeDiets),
    excludeAllergens: pick(explicit.excludeAllergens, parsed.excludeAllergens),
    locations: pick(explicit.locations, parsed.locations),
    periods: pick(explicit.periods, parsed.periods),
    ranges: { ...(parsed.ranges ?? {}), ...(explicit.ranges ?? {}) },
    sort: explicit.sort ?? parsed.sort,
  };
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const today = campusToday();
  const rawQ = first(params.q)?.slice(0, 200) ?? "";
  const parsed = rawQ ? parseQuery(rawQ) : null;
  const explicit = specFromParams({ ...params, q: undefined });
  const spec = parsed ? mergeSpec(explicit, parsed.spec) : explicit;

  const dates = await getAvailableDates();
  const dateParam = first(params.date) ?? (parsed?.date === "tomorrow" ? addDays(today, 1) : today);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const [day, ratings] = await Promise.all([getMenuDay(date), getRatingStats()]);

  const openNow = first(params.open) === "1" || parsed?.openNow;
  if (openNow) {
    const states = await Promise.all(LOCATIONS.map(async (l) => ({ slug: l.slug, s: openStateNow(await getDayHours(l.slug, date)) })));
    spec.openLocations = states.filter((x) => x.s.state === "open").map((x) => x.slug);
  }

  let results = applyFilters(day.items, spec, ratings);
  const near = first(params.near) ?? parsed?.nearBuilding;
  const building = BUILDINGS.find((b) => b.code === near);
  if (building && !spec.sort) {
    const dist = new Map(LOCATIONS.map((l) => [l.slug, distanceMetres(building.lat, building.lng, l.approxLat, l.approxLng)]));
    results = [...results].sort((a, b) => (dist.get(a.item.locationSlug) ?? 1e9) - (dist.get(b.item.locationSlug) ?? 1e9));
  }

  const page = Math.max(1, Number(first(params.page)) || 1);
  const view = first(params.view) === "list" ? "list" : "grid";
  const shown = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pages = Math.ceil(results.length / PAGE_SIZE);
  const stations = [...new Set(day.items.filter((i) => !spec.locations?.length || spec.locations.includes(i.locationSlug)).flatMap((i) => i.stations))].sort();

  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== "page") u.set(k, v);
    u.set("page", String(p));
    return `/search?${u}`;
  };

  return (
    <div>
      <PageHeader
        title={rawQ ? `“${rawQ}”` : `${formatDateLabel(day.date, today)}'s menu`}
        subtitle={`${results.length.toLocaleString()} of ${day.items.length.toLocaleString()} dishes`}
      >
        <ViewToggle view={view} />
      </PageHeader>

      {parsed && parsed.explanations.length > 0 && (
        <p className="-mt-3 mb-4 text-sm text-muted">
          Showing dishes that are: <span className="font-semibold text-text">{parsed.explanations.join(" · ")}</span>
        </p>
      )}
      {parsed?.withinDailyBudget && (
        <Notice className="mb-4">
          To filter by your remaining daily budget, open the <Link href="/">Explore page</Link>, which shows a &quot;Within today&apos;s budget&quot; list once your meal plan is set up in the Tracker.
        </Notice>
      )}
      {day.isFallback && day.items.length > 0 && (
        <Notice tone="warning" className="mb-4">
          The menu for {formatDateLabel(day.requested, today)} isn&apos;t available, so this is the {formatDateLabel(day.date, today)} menu. It may be outdated.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <FilterPanel spec={spec} dates={dates.filter((d) => d >= today)} date={day.date} stations={stations} openNow={Boolean(openNow)} near={building?.code ?? null} />
        <div className="min-w-0 space-y-4">
          {(spec.excludeAllergens?.length ?? 0) > 0 && (
            <Notice tone="warning" title={spec.strict ? "Strict allergen mode is on" : "Allergen filter"}>
              {spec.strict
                ? "Dishes without official allergen information are hidden. "
                : "Dishes without official allergen information are shown with a warning. Turn on strict mode to hide them. "}
              {ALLERGY_DISCLAIMER}
            </Notice>
          )}
          {shown.length === 0 ? (
            <EmptyState icon={<SearchX className="h-8 w-8" />} title="No dishes match">
              Try removing a filter or searching a different day.{" "}
              {(spec.diets?.length ?? 0) > 0 && "Dietary filters only match dishes that McMaster officially classifies, so some dishes that might suit you won't appear."}
            </EmptyState>
          ) : (
            <FoodGrid view={view}>
              {shown.map((r) => (
                <FoodCard key={r.item.id} item={r.item} stats={ratings.get(r.item.id)} warnings={r.warnings} view={view} />
              ))}
            </FoodGrid>
          )}
          {pages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-center gap-2 pt-2">
              {page > 1 && (
                <Link href={pageHref(page - 1)} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">
                  Previous
                </Link>
              )}
              <span className="text-sm text-muted">
                Page {page} of {pages}
              </span>
              {page < pages && (
                <Link href={pageHref(page + 1)} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">
                  Next
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
