/**
 * Deterministic recommendations with explanations.
 *
 * Hard constraints (diet tags, allergen exclusions, budget) are applied with
 * the same filter engine as search, so a recommendation can never conflict
 * with a strict dietary or allergen preference.
 */
import { applyFilters, proteinPerDollar, type FilterSpec } from "./filters";
import { bayesianRating } from "./ratings";
import type { Allergen, DietaryTag, MenuItem, RatingStats } from "./types";

export interface Preferences {
  diets: DietaryTag[];
  excludeDiets?: DietaryTag[];
  excludeAllergens: Allergen[];
  strict: boolean;
  favouriteIds: string[];
  favouriteLocations: string[];
  maxPriceCents?: number | null;
  proteinFocus?: boolean;
  hideCalories?: boolean;
}

export interface Recommendation {
  item: MenuItem;
  score: number;
  reasons: string[];
  warnings: string[];
}

export type RecCategory =
  | "for_you"
  | "best_value"
  | "top_rated"
  | "affordable"
  | "high_protein"
  | "new_to_try"
  | "within_budget";

export function recommend(
  items: MenuItem[],
  prefs: Preferences,
  category: RecCategory,
  opts: { ratings?: Map<string, RatingStats>; budgetCents?: number | null; triedIds?: string[]; limit?: number; today?: string } = {},
): Recommendation[] {
  const ratings = opts.ratings ?? new Map();
  const spec: FilterSpec = {
    diets: prefs.diets,
    excludeDiets: prefs.excludeDiets,
    excludeAllergens: prefs.excludeAllergens,
    strict: prefs.strict,
  };
  if (category === "within_budget" && opts.budgetCents != null) spec.priceMaxCents = opts.budgetCents;
  else if (prefs.maxPriceCents != null) spec.priceMaxCents = prefs.maxPriceCents;
  if (category === "affordable") {
    spec.priceMaxCents = Math.min(spec.priceMaxCents ?? Infinity, 800);
    spec.priceMinCents = 300; // skip sides and add-ons like gravy
  }
  if (category === "high_protein") spec.ranges = { protein_g: { min: 25 } };

  const tried = new Set(opts.triedIds ?? []);
  const favs = new Set(prefs.favouriteIds);
  const favLocs = new Set(prefs.favouriteLocations);
  const recs: Recommendation[] = [];

  for (const { item, warnings } of applyFilters(items, spec, ratings)) {
    const reasons: string[] = [];
    let score = 0;
    const stats = ratings.get(item.id);
    const rating = stats ? bayesianRating(stats.avgOverall, stats.reviewCount) : null;
    const ppd = proteinPerDollar(item);
    const protein = item.nutritionSuspect ? null : (item.nutrition.protein_g ?? null);

    if (prefs.diets.length) reasons.push(`Officially ${prefs.diets.map(label).join(" + ")}`);
    if (prefs.excludeAllergens.length && item.allergenStatus !== "unknown") reasons.push("No listed conflicts with your allergen settings");

    switch (category) {
      case "best_value":
        if (ppd == null) continue;
        score = ppd + (rating ?? 3.5) / 2;
        reasons.push(`${ppd.toFixed(1)} g protein per dollar`);
        break;
      case "top_rated":
        if (rating == null) continue;
        score = rating;
        reasons.push(`Rated ${stats!.avgOverall!.toFixed(1)}★ across ${stats!.reviewCount} review${stats!.reviewCount === 1 ? "" : "s"}`);
        break;
      case "affordable":
        if (item.priceCents == null) continue;
        score = 1000 - item.priceCents / 10 + (protein ?? 0) / 5;
        reasons.push(`$${(item.priceCents / 100).toFixed(2)}`);
        break;
      case "high_protein":
        score = (protein ?? 0) + (ppd ?? 0);
        reasons.push(`${protein} g protein`);
        break;
      case "within_budget":
        if (item.priceCents == null) continue;
        score = (protein ?? 0) / 2 + (rating ?? 3.5) * 3;
        reasons.push(`Fits today's remaining budget at $${(item.priceCents / 100).toFixed(2)}`);
        break;
      case "new_to_try":
        // A random real dish (not a side or add-on) that changes every day, skipping what the user already eats.
        if (tried.has(item.id) || item.priceCents == null || item.priceCents < 400) continue;
        if (!item.nutritionSuspect && item.nutrition.calories != null && item.nutrition.calories < 250) continue;
        score = dailyRandom(opts.today ?? item.date, item.id);
        reasons.push(item.firstSeen === opts.today ? "New on the menu today" : tried.size ? "You haven't logged this yet" : "Today's random pick");
        break;
      case "for_you":
      default:
        score = (rating ?? 3.5) * 2;
        if (favs.has(item.id)) {
          score += 6;
          reasons.push("One of your favourites");
        }
        if (favLocs.has(item.locationSlug)) {
          score += 2;
          reasons.push(`At ${item.locationName}, a favourite spot`);
        }
        if (prefs.proteinFocus && protein != null && protein >= 25) {
          score += 3;
          reasons.push(`${protein} g protein`);
        }
        if (ppd != null) score += Math.min(ppd, 6) / 2;
        if (rating != null && stats!.reviewCount >= 3) reasons.push(`${stats!.avgOverall!.toFixed(1)}★ from students`);
        break;
    }
    if (item.priceCents == null) score -= 1;
    recs.push({ item, score, reasons: [...new Set(reasons)], warnings });
  }
  recs.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  return (category === "new_to_try" ? spreadOut(recs) : recs).slice(0, opts.limit ?? 12);
}

/** At most two picks per location up front, so a random row isn't five grab-and-go salads from one café. */
function spreadOut(recs: Recommendation[]): Recommendation[] {
  const seen = new Map<string, number>();
  const first: Recommendation[] = [];
  const later: Recommendation[] = [];
  for (const r of recs) {
    const n = seen.get(r.item.locationSlug) ?? 0;
    seen.set(r.item.locationSlug, n + 1);
    (n < 2 ? first : later).push(r);
  }
  return [...first, ...later];
}

/** A stable number in [0, 1) for a dish on a given day, so the pick changes daily but not on every reload. */
export function dailyRandom(day: string, id: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${day}:${id}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 2 ** 32;
}

function label(tag: DietaryTag): string {
  return { halal: "Halal", vegan: "Vegan", vegetarian: "Vegetarian", gluten_free: "Gluten-free", kosher: "Kosher" }[tag];
}
