"use client";

import { ArrowUp, LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { applyFilters, type FilterSpec, type SortKey } from "@/lib/filters";
import { useHydrated, useStore } from "@/lib/store";
import { sectionState, sectionsFor, formatSection, type StationSection } from "@/lib/station-hours";
import type { DietaryTag, MealPeriod, MenuItem, RatingStats } from "@/lib/types";
import { useCampusClock } from "./station-hours-card";
import { DIET_LABELS } from "./dietary";
import { FoodCard, FoodGrid } from "./food-card";
import { EmptyState } from "./ui";

const DIETS: DietaryTag[] = ["halal", "vegetarian", "vegan", "gluten_free"];
const PERIODS: [MealPeriod, string][] = [
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
];
const SORTS: [SortKey | "menu", string][] = [
  ["menu", "Menu order"],
  ["price_asc", "Cheapest"],
  ["protein_desc", "Most protein"],
  ["protein_per_dollar", "Best value"],
  ["rating", "Top rated"],
];
const PREVIEW = 6;

export function LocationMenu({
  items,
  ratings,
  sections = [],
  locationCloses = null,
}: {
  items: MenuItem[];
  ratings: Record<string, RatingStats>;
  sections?: StationSection[];
  locationCloses?: string | null;
}) {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  const [q, setQ] = useState("");
  const [diets, setDiets] = useState<DietaryTag[]>([]);
  const [periods, setPeriods] = useState<MealPeriod[]>([]);
  const [station, setStation] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey | "menu">("menu");
  const [useProfile, setUseProfile] = useState(false);
  const [servingNow, setServingNow] = useState(false);
  const clock = useCampusClock();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [showTop, setShowTop] = useState(false);
  const [view, setView] = useState<"grid" | "list">("list");

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const resultsRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const filterKey = JSON.stringify([q, diets, periods, station, sort, useProfile]);
  useEffect(() => {
    // When a filter changes while scrolled past the results, jump back to the first result.
    const el = resultsRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - (barRef.current?.offsetHeight ?? 0) - 80;
    if (window.scrollY > top) window.scrollTo({ top, behavior: "smooth" });
  }, [filterKey]);

  const ratingMap = useMemo(() => new Map(Object.entries(ratings)), [ratings]);
  /** Why a dish isn't being served right now, or null if it is (or we don't know). */
  const notServing = (item: MenuItem): string | null => {
    if (!clock) return null;
    const relevant = sectionsFor(sections, [...item.stations, ...item.courses]);
    if (!relevant.length) return null;
    const states = relevant.map((sec) => ({ sec, st: sectionState(sec, clock.weekday, clock.minutes, locationCloses) }));
    if (states.some((x) => x.st.state === "open")) return null;
    const first = states.find((x) => x.st.state === "later") ?? states[0];
    return `${first.st.label} · ${formatSection(first.sec)}`;
  };
  const stations = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((i) => counts.set(i.stations[0], (counts.get(i.stations[0]) ?? 0) + 1));
    return [...counts.entries()];
  }, [items]);
  const hasPeriods = useMemo(() => PERIODS.some(([p]) => items.some((i) => i.mealPeriods.includes(p))), [items]);
  const profileSet = hydrated && (prefs.diets.length > 0 || prefs.excludeDiets.length > 0 || prefs.excludeAllergens.length > 0);

  const spec: FilterSpec = {
    q: q.trim() || undefined,
    diets: [...new Set([...diets, ...(useProfile ? prefs.diets : [])])],
    excludeDiets: useProfile ? prefs.excludeDiets : [],
    excludeAllergens: useProfile ? prefs.excludeAllergens : [],
    strict: useProfile && prefs.strict,
    periods,
    stations: station ? [station] : [],
    sort: sort === "menu" ? (q.trim() ? "relevance" : undefined) : sort,
  };
  const results = applyFilters(items, spec, ratingMap).filter((r) => !servingNow || !notServing(r.item));
  // "Menu order" keeps the official order inside each station.
  const ordered = sort === "menu" && !q.trim() ? items.filter((i) => results.some((r) => r.item.id === i.id)).map((i) => results.find((r) => r.item.id === i.id)!) : results;
  const grouped = sort === "menu" && !q.trim();
  const filtersOn = Boolean(q.trim() || diets.length || periods.length || station || useProfile || servingNow || sort !== "menu");

  const groups = new Map<string, typeof ordered>();
  if (grouped) for (const r of ordered) groups.set(r.item.stations[0], [...(groups.get(r.item.stations[0]) ?? []), r]);

  const chip = (on: boolean) =>
    cn("shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary text-on-primary" : "border-border bg-surface hover:border-primary");

  function reset() {
    setQ("");
    setDiets([]);
    setPeriods([]);
    setStation(null);
    setSort("menu");
    setUseProfile(false);
    setServingNow(false);
  }

  const card = (r: (typeof ordered)[number]) => {
    const off = notServing(r.item);
    return (
      <div key={r.item.id} className={cn("relative", off && "rounded-[calc(var(--radius-card)+4px)] bg-surface-2 p-1.5 [&_article]:shadow-none")}>
        {off && <p className="mb-1 px-1 text-xs font-semibold text-gold">Not served right now · {off}</p>}
        <FoodCard item={r.item} stats={ratingMap.get(r.item.id)} warnings={r.warnings} showLocation={false} view={view} />
      </div>
    );
  };

  return (
    <div>
      <div ref={barRef} className="sticky top-[65px] z-20 -mx-4 border-b border-border bg-bg/95 px-4 pb-3 pt-3 backdrop-blur">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search this menu</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search this menu" className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm" />
          </label>
          <div role="group" aria-label="Layout" className="flex shrink-0 rounded-xl border border-border bg-surface p-0.5">
            {(
              [
                ["list", List, "List view"],
                ["grid", LayoutGrid, "Grid view"],
              ] as const
            ).map(([v, Icon, label]) => (
              <button key={v} type="button" aria-pressed={view === v} aria-label={label} onClick={() => setView(v)} className={cn("rounded-lg p-2", view === v ? "bg-primary-soft text-primary" : "text-muted")}>
                <Icon className="h-4 w-4" aria-hidden />
              </button>
            ))}
          </div>
          <label className="shrink-0">
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey | "menu")} className="h-10 rounded-xl border border-border bg-surface px-2 text-sm">
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="scrollbar-none mt-2 flex gap-2 overflow-x-auto">
          {profileSet && (
            <button type="button" aria-pressed={useProfile} onClick={() => setUseProfile((v) => !v)} className={chip(useProfile)}>
              <SlidersHorizontal className="mr-1 inline h-3.5 w-3.5" aria-hidden />
              My diet
            </button>
          )}
          {sections.length > 0 && (
            <button type="button" aria-pressed={servingNow} onClick={() => setServingNow((v) => !v)} className={chip(servingNow)}>
              Serving now
            </button>
          )}
          {DIETS.map((d) => (
            <button key={d} type="button" aria-pressed={diets.includes(d)} onClick={() => setDiets((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))} className={chip(diets.includes(d))}>
              {DIET_LABELS[d]}
            </button>
          ))}
          {hasPeriods &&
            PERIODS.map(([p, l]) => (
              <button key={p} type="button" aria-pressed={periods.includes(p)} onClick={() => setPeriods((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]))} className={chip(periods.includes(p))}>
                {l}
              </button>
            ))}
        </div>
        <nav aria-label="Stations" className="scrollbar-none mt-2 flex gap-2 overflow-x-auto">
          <button type="button" aria-pressed={!station} onClick={() => setStation(null)} className={cn(chip(!station), "text-xs")}>
            All stations
          </button>
          {stations.map(([st, n]) => (
            <button key={st} type="button" aria-pressed={station === st} onClick={() => setStation(station === st ? null : st)} className={cn(chip(station === st), "text-xs")}>
              {st} <span className="opacity-70">{n}</span>
            </button>
          ))}
        </nav>
        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span>
            {ordered.length} of {items.length} dishes
          </span>
          {filtersOn && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 font-semibold text-primary">
              <X className="h-3.5 w-3.5" aria-hidden /> Clear
            </button>
          )}
        </div>
      </div>

      <div ref={resultsRef} className="mt-4 space-y-6">
        {ordered.length === 0 ? (
          <EmptyState title="Nothing matches">Try removing a filter. Diet filters only match dishes McMaster officially labels.</EmptyState>
        ) : grouped ? (
          [...groups.entries()].map(([st, list]) => {
            const open = expanded.has(st) || station === st || list.length <= PREVIEW + 2;
            const shown = open ? list : list.slice(0, PREVIEW);
            return (
              <section key={st} aria-label={st}>
                <h3 className="mb-2 flex items-baseline justify-between gap-2 font-display text-lg font-bold">
                  {st}
                  <span className="text-xs font-normal text-muted">{list.length} dishes</span>
                </h3>
                <FoodGrid view={view}>{shown.map(card)}</FoodGrid>
                {!open && (
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => new Set(e).add(st))}
                    className="mt-2 w-full rounded-xl border border-dashed border-border py-2.5 text-sm font-semibold text-primary hover:border-primary"
                  >
                    Show all {list.length} at {st}
                  </button>
                )}
              </section>
            );
          })
        ) : (
          <FoodGrid view={view}>{ordered.map(card)}</FoodGrid>
        )}
      </div>

      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-[calc(var(--tabbar-space)+0.5rem)] right-4 z-30 grid h-12 w-12 place-items-center rounded-full bg-primary text-on-primary shadow-lg lg:bottom-8"
          aria-label="Back to top"
        >
          <ArrowUp className="h-5 w-5" aria-hidden />
        </button>
      )}
    </div>
  );
}
