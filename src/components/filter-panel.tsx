"use client";

import { Bookmark, SlidersHorizontal, Trash2, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { cn } from "@/lib/cn";
import { RANGE_KEYS, paramsFromSpec, type FilterSpec, type RangeKey, type SortKey } from "@/lib/filters";
import { BUILDINGS, LOCATIONS } from "@/lib/locations";
import { NUTRIENT_LABELS } from "@/lib/nutrition";
import { setStore, uid, useHydrated, useStore } from "@/lib/store";
import { formatDateLabel } from "@/lib/time";
import { ALLERGENS, DIETARY_TAGS, type Allergen, type DietaryTag, type MealPeriod } from "@/lib/types";
import { ALLERGEN_LABELS, DIET_LABELS } from "./dietary";
import { Button } from "./ui";

const SORTS: [SortKey, string][] = [
  ["relevance", "Best match"],
  ["rating", "Top rated"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["protein_desc", "Most protein"],
  ["protein_per_dollar", "Protein per dollar"],
  ["calories_asc", "Fewest calories"],
  ["name", "Name"],
];

const PERIODS: [MealPeriod, string][] = [
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
];

const PRICE_PRESETS = [5, 10, 15];

export function FilterPanel({
  spec: initial,
  dates,
  date,
  stations,
  openNow: initialOpen,
  near: initialNear,
}: {
  spec: FilterSpec;
  dates: string[];
  date: string;
  stations: string[];
  openNow: boolean;
  near: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const store = useStore();
  const hydrated = useHydrated();
  const [spec, setSpec] = useState<FilterSpec>(initial);
  const [open, setOpen] = useState(false);
  const [openNow, setOpenNow] = useState(initialOpen);
  const [near, setNear] = useState(initialNear ?? "");
  const [day, setDay] = useState(date);
  const [presetName, setPresetName] = useState("");

  const toggle = <T,>(list: T[] | undefined, v: T): T[] => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);
  const setRange = (k: RangeKey, bound: "min" | "max", v: string) =>
    setSpec((s) => ({ ...s, ranges: { ...s.ranges, [k]: { ...s.ranges?.[k], [bound]: v === "" ? undefined : Number(v) } } }));

  function buildQuery(s: FilterSpec = spec) {
    const u = paramsFromSpec({ ...s, q: undefined });
    const q = params.get("q");
    if (q) u.set("q", q);
    if (openNow) u.set("open", "1");
    if (near) u.set("near", near);
    if (day !== dates[0]) u.set("date", day);
    const view = params.get("view");
    if (view) u.set("view", view);
    return u.toString();
  }

  function apply(s: FilterSpec = spec) {
    router.push(`${pathname}?${buildQuery(s)}`);
    setOpen(false);
  }

  function useProfile() {
    const p = store.prefs;
    const next = { ...spec, diets: p.diets, excludeDiets: p.excludeDiets, excludeAllergens: p.excludeAllergens, strict: p.strict };
    setSpec(next);
    apply(next);
  }

  const activeCount =
    (spec.diets?.length ?? 0) +
    (spec.excludeDiets?.length ?? 0) +
    (spec.excludeAllergens?.length ?? 0) +
    (spec.locations?.length ?? 0) +
    (spec.periods?.length ?? 0) +
    (spec.stations?.length ?? 0) +
    Object.values(spec.ranges ?? {}).filter((r) => r?.min != null || r?.max != null).length +
    (spec.priceMaxCents != null || spec.priceMinCents != null ? 1 : 0) +
    (spec.strict ? 1 : 0) +
    (openNow ? 1 : 0);

  const chip = (on: boolean) =>
    cn("rounded-full border px-3 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border bg-surface hover:border-primary");

  return (
    <aside aria-label="Filters">
      <div className="flex gap-2 lg:hidden">
        <Button variant="secondary" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="filters-body" className="flex-1">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters {activeCount > 0 && `(${activeCount})`}
        </Button>
      </div>
      <form
        id="filters-body"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
        className={cn("mt-3 space-y-5 rounded-2xl border border-border bg-surface p-4 lg:mt-0 lg:block", open ? "block" : "hidden")}
      >
        {hydrated && (store.prefs.diets.length > 0 || store.prefs.excludeDiets.length > 0 || store.prefs.excludeAllergens.length > 0) && (
          <Button variant="secondary" size="sm" onClick={useProfile} className="w-full">
            Apply my dietary profile
          </Button>
        )}

        <label className="block text-sm">
          <span className="font-semibold">Sort by</span>
          <select value={spec.sort ?? (params.get("q") ? "relevance" : "name")} onChange={(e) => setSpec((s) => ({ ...s, sort: e.target.value as SortKey }))} className="mt-1 h-10 w-full rounded-xl border border-border bg-bg px-3">
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>

        {dates.length > 1 && (
          <label className="block text-sm">
            <span className="font-semibold">Day</span>
            <select value={day} onChange={(e) => setDay(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-border bg-bg px-3">
              {dates.map((d) => (
                <option key={d} value={d}>
                  {formatDateLabel(d, dates[0])}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Dietary (official only)</legend>
          <div className="flex flex-wrap gap-2">
            {DIETARY_TAGS.filter((t) => t !== "kosher").map((t: DietaryTag) => (
              <button key={t} type="button" aria-pressed={spec.diets?.includes(t) ?? false} onClick={() => setSpec((s) => ({ ...s, diets: toggle(s.diets, t) }))} className={chip(spec.diets?.includes(t) ?? false)}>
                {DIET_LABELS[t]}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">Kosher isn&apos;t published by the official source yet.</p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Hide dishes labelled</legend>
          <div className="flex flex-wrap gap-2">
            {DIETARY_TAGS.filter((t) => t !== "kosher").map((t: DietaryTag) => (
              <button key={t} type="button" aria-pressed={spec.excludeDiets?.includes(t) ?? false} onClick={() => setSpec((s) => ({ ...s, excludeDiets: toggle(s.excludeDiets, t) }))} className={chip(spec.excludeDiets?.includes(t) ?? false)}>
                Not {DIET_LABELS[t].toLowerCase()}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Exclude allergens</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a: Allergen) => (
              <button key={a} type="button" aria-pressed={spec.excludeAllergens?.includes(a) ?? false} onClick={() => setSpec((s) => ({ ...s, excludeAllergens: toggle(s.excludeAllergens, a) }))} className={chip(spec.excludeAllergens?.includes(a) ?? false)}>
                {ALLERGEN_LABELS[a]}
              </button>
            ))}
          </div>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" checked={spec.strict ?? false} onChange={(e) => setSpec((s) => ({ ...s, strict: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
            <span>
              <strong>Strict mode</strong>
              <span className="block text-xs text-muted">Hide dishes with unknown allergen or dietary info.</span>
            </span>
          </label>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Price</legend>
          <div className="mb-2 flex gap-2">
            {PRICE_PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setSpec((s) => ({ ...s, priceMinCents: undefined, priceMaxCents: s.priceMaxCents === p * 100 ? undefined : p * 100 }))} className={chip(spec.priceMaxCents === p * 100)}>
                Under ${p}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label="Min $" value={spec.priceMinCents != null ? spec.priceMinCents / 100 : undefined} onChange={(v) => setSpec((s) => ({ ...s, priceMinCents: v == null ? undefined : Math.round(v * 100) }))} step={0.5} />
            <NumberInput label="Max $" value={spec.priceMaxCents != null ? spec.priceMaxCents / 100 : undefined} onChange={(v) => setSpec((s) => ({ ...s, priceMaxCents: v == null ? undefined : Math.round(v * 100) }))} step={0.5} />
          </div>
        </fieldset>

        <details className="group" open={RANGE_KEYS.some((k) => spec.ranges?.[k])}>
          <summary className="cursor-pointer text-sm font-semibold">Nutrition ranges</summary>
          <div className="mt-3 space-y-2">
            {RANGE_KEYS.map((k) => (
              <div key={k} className={cn("grid grid-cols-[1fr_5rem_5rem] items-center gap-2 text-sm", k === "calories" && "cal")}>
                <span>
                  {NUTRIENT_LABELS[k].label} <span className="text-xs text-muted">({NUTRIENT_LABELS[k].unit})</span>
                </span>
                <input aria-label={`Minimum ${NUTRIENT_LABELS[k].label}`} type="number" min={0} placeholder="min" value={spec.ranges?.[k]?.min ?? ""} onChange={(e) => setRange(k, "min", e.target.value)} className="h-9 rounded-lg border border-border bg-bg px-2" />
                <input aria-label={`Maximum ${NUTRIENT_LABELS[k].label}`} type="number" min={0} placeholder="max" value={spec.ranges?.[k]?.max ?? ""} onChange={(e) => setRange(k, "max", e.target.value)} className="h-9 rounded-lg border border-border bg-bg px-2" />
              </div>
            ))}
          </div>
        </details>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Meal period</legend>
          <div className="flex flex-wrap gap-2">
            {PERIODS.map(([p, l]) => (
              <button key={p} type="button" aria-pressed={spec.periods?.includes(p) ?? false} onClick={() => setSpec((s) => ({ ...s, periods: toggle(s.periods, p) }))} className={chip(spec.periods?.includes(p) ?? false)}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Location</legend>
          <div className="flex flex-wrap gap-2">
            {LOCATIONS.filter((l) => l.hasOfficialMenu).map((l) => (
              <button key={l.slug} type="button" aria-pressed={spec.locations?.includes(l.slug) ?? false} onClick={() => setSpec((s) => ({ ...s, locations: toggle(s.locations, l.slug), stations: [] }))} className={chip(spec.locations?.includes(l.slug) ?? false)}>
                {l.name}
              </button>
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Open now
          </label>
          <label className="mt-3 block text-sm">
            <span className="font-semibold">Near building</span>
            <select value={near} onChange={(e) => setNear(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-border bg-bg px-3">
              <option value="">Anywhere</option>
              {BUILDINGS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        </fieldset>

        {stations.length > 0 && stations.length <= 60 && (
          <label className="block text-sm">
            <span className="font-semibold">Station</span>
            <select
              multiple
              value={spec.stations ?? []}
              onChange={(e) => setSpec((s) => ({ ...s, stations: [...e.target.selectedOptions].map((o) => o.value) }))}
              className="mt-1 h-28 w-full rounded-xl border border-border bg-bg px-2 py-1"
            >
              {stations.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Community</legend>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label="Min rating" value={spec.minRating} onChange={(v) => setSpec((s) => ({ ...s, minRating: v }))} step={0.5} max={5} />
            <NumberInput label="Min reviews" value={spec.minReviews} onChange={(v) => setSpec((s) => ({ ...s, minReviews: v }))} step={1} />
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={spec.hasPhotos ?? false} onChange={(e) => setSpec((s) => ({ ...s, hasPhotos: e.target.checked }))} className="h-4 w-4 accent-[var(--primary)]" />
            Has student photos
          </label>
        </fieldset>

        <div className="sticky bottom-[var(--tabbar-space)] flex gap-2 bg-surface pt-2 lg:static">
          <Button type="submit" className="flex-1">
            Show results
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSpec({});
              setOpenNow(false);
              setNear("");
              router.push(`${pathname}${params.get("q") ? `?q=${encodeURIComponent(params.get("q")!)}` : ""}`);
            }}
            aria-label="Clear filters"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <div className="border-t border-border pt-4">
          <p className="mb-2 text-sm font-semibold">Saved presets</p>
          {hydrated && store.presets.length > 0 && (
            <ul className="mb-2 space-y-1">
              {store.presets.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                  <button type="button" className="truncate text-left text-primary hover:underline" onClick={() => router.push(`${pathname}?${p.query}`)}>
                    {p.name}
                  </button>
                  <button type="button" aria-label={`Delete preset ${p.name}`} onClick={() => setStore((s) => ({ ...s, presets: s.presets.filter((x) => x.id !== p.id) }))} className="text-muted hover:text-danger">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input value={presetName} onChange={(e) => setPresetName(e.target.value.slice(0, 40))} placeholder="Preset name" aria-label="Preset name" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-bg px-2 text-sm" />
            <Button
              size="sm"
              variant="secondary"
              disabled={!presetName.trim()}
              onClick={() => {
                const query = buildQuery();
                setStore((s) => ({ ...s, presets: [...s.presets, { id: uid(), name: presetName.trim(), query }].slice(-12) }));
                setPresetName("");
              }}
            >
              <Bookmark className="h-4 w-4" aria-hidden /> Save
            </Button>
          </div>
        </div>
      </form>
    </aside>
  );
}

function NumberInput({ label, value, onChange, step = 1, max }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; step?: number; max?: number }) {
  return (
    <label className="block text-xs text-muted">
      {label}
      <input type="number" min={0} max={max} step={step} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} className="mt-1 h-9 w-full rounded-lg border border-border bg-bg px-2 text-sm text-text" />
    </label>
  );
}
