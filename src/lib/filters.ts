/**
 * Composable, deterministic filtering for menu items.
 *
 * Safety rules (see docs/DATA_SOURCES.md):
 * - A dietary tag (halal, vegan, ...) matches ONLY when the official label
 *   carries it. Names are never used to infer a classification.
 * - Allergen exclusions remove items whose official label lists the allergen.
 *   Items with unknown allergen info are kept with a warning, or removed in
 *   strict mode.
 * - Unknown nutrient values or prices never satisfy a numeric range.
 */
import type { Allergen, DietaryTag, MealPeriod, MenuItem, NutrientKey, RatingStats } from "./types";
import { bayesianRating } from "./ratings";

export type RangeKey = Extract<
  NutrientKey,
  "calories" | "protein_g" | "carbohydrate_g" | "fat_g" | "fibre_g" | "sugar_g" | "sodium_mg"
>;
export const RANGE_KEYS: RangeKey[] = [
  "calories",
  "protein_g",
  "carbohydrate_g",
  "fat_g",
  "fibre_g",
  "sugar_g",
  "sodium_mg",
];

export type SortKey =
  | "relevance"
  | "price_asc"
  | "price_desc"
  | "protein_desc"
  | "protein_per_dollar"
  | "calories_asc"
  | "rating"
  | "name";

export interface FilterSpec {
  q?: string;
  locations?: string[];
  stations?: string[];
  periods?: MealPeriod[];
  diets?: DietaryTag[];
  /** Hide dishes officially carrying any of these labels (e.g. someone who does not eat halal). */
  excludeDiets?: DietaryTag[];
  excludeAllergens?: Allergen[];
  strict?: boolean;
  ranges?: Partial<Record<RangeKey, { min?: number; max?: number }>>;
  priceMinCents?: number;
  priceMaxCents?: number;
  minRating?: number;
  minReviews?: number;
  hasPhotos?: boolean;
  onlyIds?: string[];
  openLocations?: string[];
  sort?: SortKey;
}

export interface FilteredItem {
  item: MenuItem;
  warnings: string[];
  score: number;
}

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function textScore(item: MenuItem, q: string): number {
  const terms = normalizeText(q).split(" ").filter(Boolean);
  if (!terms.length) return 1;
  const name = normalizeText(item.name);
  const meta = normalizeText(`${item.stations.join(" ")} ${item.locationName} ${item.courses.join(" ")}`);
  const ingredients = normalizeText(item.ingredients ?? "");
  let score = 0;
  for (const t of terms) {
    if (name.split(" ").includes(t)) score += 3;
    else if (name.includes(t)) score += 2;
    else if (meta.includes(t)) score += 1;
    else if (ingredients.includes(t)) score += 0.5;
    else return 0; // every term must match somewhere
  }
  return score;
}

export function proteinPerDollar(item: MenuItem): number | null {
  const p = item.nutritionSuspect ? null : item.nutrition.protein_g;
  if (p == null || item.priceCents == null || item.priceCents <= 0) return null;
  return p / (item.priceCents / 100);
}

export function applyFilters(
  items: MenuItem[],
  spec: FilterSpec,
  ratings: Map<string, RatingStats> = new Map(),
): FilteredItem[] {
  const out: FilteredItem[] = [];
  const onlyIds = spec.onlyIds ? new Set(spec.onlyIds) : null;
  for (const item of items) {
    const warnings: string[] = [];
    if (onlyIds && !onlyIds.has(item.id)) continue;
    if (spec.locations?.length && !spec.locations.includes(item.locationSlug)) continue;
    if (spec.openLocations && !spec.openLocations.includes(item.locationSlug)) continue;
    if (spec.stations?.length && !item.stations.some((s) => spec.stations!.includes(s))) continue;
    if (spec.periods?.length && !item.mealPeriods.some((p) => p === "all_day" || spec.periods!.includes(p))) continue;

    if (spec.diets?.length) {
      if (!spec.diets.every((d) => item.dietaryTags.includes(d))) continue;
    }

    if (spec.excludeDiets?.length) {
      if (item.dietaryTags.some((d) => spec.excludeDiets!.includes(d))) continue;
      // Without an official label we can't tell, so say so (or hide it in strict mode).
      if (item.labelStatus !== "official") {
        if (spec.strict) continue;
        warnings.push("Dietary labels aren't available for this item, so it may still be one you excluded.");
      }
    }

    if (spec.excludeAllergens?.length) {
      if (item.allergenStatus === "official") {
        if (item.allergens.some((a) => spec.excludeAllergens!.includes(a))) continue;
      } else if (item.allergenStatus === "unknown") {
        if (spec.strict) continue;
        warnings.push("Allergen information is not available for this item.");
      }
    }
    if (spec.strict && spec.diets?.length && item.labelStatus !== "official") continue;

    let rangeFail = false;
    for (const key of RANGE_KEYS) {
      const r = spec.ranges?.[key];
      if (!r || (r.min == null && r.max == null)) continue;
      const v = item.nutritionSuspect ? null : item.nutrition[key];
      if (v == null || (r.min != null && v < r.min) || (r.max != null && v > r.max)) {
        rangeFail = true;
        break;
      }
    }
    if (rangeFail) continue;

    if (spec.priceMinCents != null || spec.priceMaxCents != null) {
      if (item.priceCents == null) continue;
      if (spec.priceMinCents != null && item.priceCents < spec.priceMinCents) continue;
      if (spec.priceMaxCents != null && item.priceCents > spec.priceMaxCents) continue;
    }

    const stats = ratings.get(item.id);
    if (spec.minRating != null && (stats?.avgOverall ?? 0) < spec.minRating) continue;
    if (spec.minReviews != null && (stats?.reviewCount ?? 0) < spec.minReviews) continue;
    if (spec.hasPhotos && !(stats && stats.photoCount > 0)) continue;

    const score = spec.q ? textScore(item, spec.q) : 1;
    if (score <= 0) continue;
    out.push({ item, warnings, score });
  }
  return sortItems(out, spec.sort ?? (spec.q ? "relevance" : "name"), ratings);
}

/** A nutrient value, or null when the official numbers look wrong. */
function trusted(item: MenuItem, key: NutrientKey): number | null {
  return item.nutritionSuspect ? null : (item.nutrition[key] ?? null);
}

function nullsLast(a: number | null | undefined, b: number | null | undefined, dir: 1 | -1): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return (a - b) * dir;
}

export function sortItems(
  list: FilteredItem[],
  sort: SortKey,
  ratings: Map<string, RatingStats> = new Map(),
): FilteredItem[] {
  const byName = (a: FilteredItem, b: FilteredItem) => a.item.name.localeCompare(b.item.name);
  const cmp: Record<SortKey, (a: FilteredItem, b: FilteredItem) => number> = {
    relevance: (a, b) => b.score - a.score || byName(a, b),
    name: byName,
    price_asc: (a, b) => nullsLast(a.item.priceCents, b.item.priceCents, 1) || byName(a, b),
    price_desc: (a, b) => nullsLast(a.item.priceCents, b.item.priceCents, -1) || byName(a, b),
    protein_desc: (a, b) => nullsLast(trusted(a.item, "protein_g"), trusted(b.item, "protein_g"), -1) || byName(a, b),
    calories_asc: (a, b) => nullsLast(trusted(a.item, "calories"), trusted(b.item, "calories"), 1) || byName(a, b),
    protein_per_dollar: (a, b) => nullsLast(proteinPerDollar(a.item), proteinPerDollar(b.item), -1) || byName(a, b),
    rating: (a, b) => {
      const ra = ratings.get(a.item.id);
      const rb = ratings.get(b.item.id);
      const sa = ra ? bayesianRating(ra.avgOverall, ra.reviewCount) : null;
      const sb = rb ? bayesianRating(rb.avgOverall, rb.reviewCount) : null;
      return nullsLast(sa, sb, -1) || byName(a, b);
    },
  };
  return [...list].sort(cmp[sort]);
}

// ---------------------------------------------------------------------------
// URL <-> FilterSpec
// ---------------------------------------------------------------------------

type Params = Record<string, string | string[] | undefined>;

function list(v: string | string[] | undefined): string[] {
  if (v == null) return [];
  return (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean);
}

function num(v: string | string[] | undefined): number | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  if (s == null || s === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

const SORTS: SortKey[] = ["relevance", "price_asc", "price_desc", "protein_desc", "protein_per_dollar", "calories_asc", "rating", "name"];

export function specFromParams(p: Params): FilterSpec {
  const ranges: FilterSpec["ranges"] = {};
  for (const k of RANGE_KEYS) {
    const min = num(p[`${k}_min`]);
    const max = num(p[`${k}_max`]);
    if (min != null || max != null) ranges[k] = { min, max };
  }
  const priceMin = num(p.price_min);
  const priceMax = num(p.price_max);
  const sort = (Array.isArray(p.sort) ? p.sort[0] : p.sort) as SortKey | undefined;
  return {
    q: (Array.isArray(p.q) ? p.q[0] : p.q)?.slice(0, 200) || undefined,
    locations: list(p.loc),
    stations: list(p.station),
    periods: list(p.period) as MealPeriod[],
    diets: list(p.diet) as DietaryTag[],
    excludeDiets: list(p.notdiet) as DietaryTag[],
    excludeAllergens: list(p.no) as Allergen[],
    strict: p.strict === "1",
    ranges,
    priceMinCents: priceMin != null ? Math.round(priceMin * 100) : undefined,
    priceMaxCents: priceMax != null ? Math.round(priceMax * 100) : undefined,
    minRating: num(p.rating_min),
    minReviews: num(p.reviews_min),
    hasPhotos: p.photos === "1",
    sort: sort && SORTS.includes(sort) ? sort : undefined,
  };
}

export function paramsFromSpec(spec: FilterSpec): URLSearchParams {
  const u = new URLSearchParams();
  if (spec.q) u.set("q", spec.q);
  if (spec.locations?.length) u.set("loc", spec.locations.join(","));
  if (spec.stations?.length) u.set("station", spec.stations.join(","));
  if (spec.periods?.length) u.set("period", spec.periods.join(","));
  if (spec.diets?.length) u.set("diet", spec.diets.join(","));
  if (spec.excludeDiets?.length) u.set("notdiet", spec.excludeDiets.join(","));
  if (spec.excludeAllergens?.length) u.set("no", spec.excludeAllergens.join(","));
  if (spec.strict) u.set("strict", "1");
  for (const [k, r] of Object.entries(spec.ranges ?? {})) {
    if (r?.min != null) u.set(`${k}_min`, String(r.min));
    if (r?.max != null) u.set(`${k}_max`, String(r.max));
  }
  if (spec.priceMinCents != null) u.set("price_min", (spec.priceMinCents / 100).toString());
  if (spec.priceMaxCents != null) u.set("price_max", (spec.priceMaxCents / 100).toString());
  if (spec.minRating != null) u.set("rating_min", String(spec.minRating));
  if (spec.minReviews != null) u.set("reviews_min", String(spec.minReviews));
  if (spec.hasPhotos) u.set("photos", "1");
  if (spec.sort) u.set("sort", spec.sort);
  return u;
}
