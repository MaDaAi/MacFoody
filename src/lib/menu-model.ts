/** Pure transforms from the ingestion JSON into UI-ready menu items. */
import type { MealPeriod, MenuItem, Nutrition, RawFood, RawOffering } from "./types";

export function mealPeriodForCourse(course: string | null, station = ""): MealPeriod {
  const c = `${course ?? ""} ${station}`.toLowerCase();
  if (/breakfast|brunch|morning|waffle/.test(c)) return "breakfast";
  if (/late ?night/.test(c)) return "late_night";
  if (/dinner|supper|evening/.test(c)) return "dinner";
  if (/lunch/.test(c)) return "lunch";
  return "all_day";
}

/**
 * Flags official nutrition that can't be right for one serving: macros that
 * add up to far more energy than the listed calories, or a single portion
 * over 5,000 kcal. Values are never changed, only flagged.
 */
export function isNutritionSuspect(n: Nutrition): boolean {
  const kcal = n.calories ?? null;
  if (kcal != null && kcal > 5000) return true;
  if ((n.protein_g ?? 0) > 250) return true;
  const macroKcal = (n.protein_g ?? 0) * 4 + (n.carbohydrate_g ?? 0) * 4 + (n.fat_g ?? 0) * 9;
  return kcal != null && macroKcal > kcal * 1.5 + 50;
}

/**
 * Merge one date's offerings with the permanent catalogue. The same dish can
 * appear in several courses/stations on one day; it becomes a single item
 * that lists all of them.
 */
export function buildMenuItems(offerings: RawOffering[], foods: Record<string, RawFood>): MenuItem[] {
  const byId = new Map<string, MenuItem>();
  for (const o of offerings) {
    const existing = byId.get(o.foodId);
    const period = mealPeriodForCourse(o.course, o.station);
    if (existing) {
      if (!existing.stations.includes(o.station)) existing.stations.push(o.station);
      if (o.course && !existing.courses.includes(o.course)) existing.courses.push(o.course);
      if (!existing.mealPeriods.includes(period)) existing.mealPeriods.push(period);
      // Prefer a published price if one row lacks it.
      if (existing.priceCents == null && o.priceCents != null) existing.priceCents = o.priceCents;
      continue;
    }
    const food = foods[o.foodId];
    const label = food?.label ?? null;
    byId.set(o.foodId, {
      id: o.foodId,
      name: o.name,
      date: o.date,
      locationSlug: o.locationSlug,
      locationName: o.locationName,
      stations: [o.station],
      courses: o.course ? [o.course] : [],
      mealPeriods: [period],
      servingUnit: o.servingUnit,
      servingText: label?.servingText ?? null,
      priceCents: o.priceCents,
      nutrition: o.nutrition ?? {},
      ingredients: label?.ingredients ?? null,
      allergens: label?.allergens ?? [],
      allergenStatus: !label
        ? "unknown"
        : label.allergens.length
          ? "official"
          : label.allergensDeclaredNone
            ? "declared_none"
            : "unknown",
      dietaryTags: label?.dietaryTags ?? [],
      extraTags: label?.unrecognizedTags ?? [],
      labelStatus: label ? "official" : "unknown",
      nutritionSuspect: isNutritionSuspect(o.nutrition ?? {}),
      sourceUrl: o.sourceUrl,
      fetchedAt: o.fetchedAt,
      firstSeen: food?.firstSeen ?? o.date,
      lastSeen: food?.lastSeen ?? o.date,
      priceHistory: food?.priceHistory ?? [],
    });
  }
  return [...byId.values()];
}
