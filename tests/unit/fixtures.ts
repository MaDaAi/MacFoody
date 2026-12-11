import type { MenuItem } from "@/lib/types";

export function item(over: Partial<MenuItem> = {}): MenuItem {
  return {
    id: over.id ?? "centro-test-00000000",
    name: "Test Bowl",
    date: "2026-12-10",
    locationSlug: "centro",
    locationName: "Centro",
    stations: ["Taste of Home"],
    courses: ["Lunch"],
    mealPeriods: ["lunch"],
    servingUnit: "Each",
    servingText: null,
    priceCents: 899,
    nutrition: { calories: 600, protein_g: 30, carbohydrate_g: 60, fat_g: 20, fibre_g: 5, sugar_g: 6, sodium_mg: 900 },
    ingredients: "Rice, Chicken",
    allergens: [],
    allergenStatus: "declared_none",
    dietaryTags: [],
    extraTags: [],
    labelStatus: "official",
    nutritionSuspect: false,
    sourceUrl: "https://example.test",
    fetchedAt: "2026-12-10T12:00:00Z",
    firstSeen: "2026-12-01",
    lastSeen: "2026-12-10",
    priceHistory: [],
    ...over,
  };
}
