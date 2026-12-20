import { describe, expect, it } from "vitest";

import { hoursAround, openStateAt, openStateOn } from "@/lib/hours";
import { buildMenuItems, isNutritionSuspect, mealPeriodForCourse } from "@/lib/menu-model";
import { macroSplit, scaleNutrition, sumNutrition, validateGoals } from "@/lib/nutrition";
import { parseQuery } from "@/lib/query-parser";
import { bayesianRating, summarize, wilsonLowerBound } from "@/lib/ratings";
import { recommend } from "@/lib/recommend";
import type { RawFood, RawOffering } from "@/lib/types";
import { item } from "./fixtures";

describe("natural language search", () => {
  it("halal meals under $12", () => {
    const r = parseQuery("Show me halal meals under $12");
    expect(r.spec.diets).toEqual(["halal"]);
    expect(r.spec.priceMaxCents).toBe(1200);
    expect(r.spec.q).toBeUndefined();
  });

  it("non-halal is an exclusion, not a halal filter", () => {
    const r = parseQuery("non-halal chicken");
    expect(r.spec.excludeDiets).toEqual(["halal"]);
    expect(r.spec.diets).toBeUndefined();
    expect(parseQuery("not halal").spec.excludeDiets).toEqual(["halal"]);
  });

  it("what can I eat at Centro today", () => {
    const r = parseQuery("What can I eat at Centro today?");
    expect(r.spec.locations).toEqual(["centro"]);
    expect(r.date).toBe("today");
  });

  it("at least 30 grams of protein", () => {
    expect(parseQuery("Find meals with at least 30 grams of protein").spec.ranges?.protein_g).toEqual({ min: 30 });
  });

  it("highest-rated meals available today", () => {
    expect(parseQuery("What are the highest-rated meals available today?").spec.sort).toBe("rating");
  });

  it("gluten-free is a diet, not an allergen phrase", () => {
    const r = parseQuery("gluten-free pasta");
    expect(r.spec.diets).toEqual(["gluten_free"]);
    expect(r.spec.excludeAllergens).toBeUndefined();
    expect(r.spec.q).toBe("pasta");
  });

  it("dairy-free and no peanuts", () => {
    const r = parseQuery("dairy-free lunch with no peanuts");
    expect(r.spec.excludeAllergens?.sort()).toEqual(["milk", "peanuts"]);
    expect(r.spec.periods).toEqual(["lunch"]);
  });

  it("vegetarian near a building and remaining budget", () => {
    const r = parseQuery("vegetarian meals near MDCL");
    expect(r.nearBuilding).toBe("MDCL");
    expect(parseQuery("What can I buy within my remaining daily budget?").withinDailyBudget).toBe(true);
  });
});

describe("ratings", () => {
  it("one 5-star review does not beat hundreds of 4.6s", () => {
    expect(bayesianRating(5, 1)!).toBeLessThan(bayesianRating(4.6, 300)!);
    expect(bayesianRating(null, 0)).toBeNull();
  });

  it("summarizes distribution", () => {
    expect(summarize([5, 4, 4, 1])).toEqual({ count: 4, average: 3.5, distribution: [1, 0, 0, 2, 1] });
  });

  it("wilson lower bound ranks more evidence higher", () => {
    expect(wilsonLowerBound(1, 1)).toBeLessThan(wilsonLowerBound(90, 100));
    expect(wilsonLowerBound(0, 0)).toBe(0);
  });
});

describe("nutrition", () => {
  it("scales servings and keeps nulls", () => {
    expect(scaleNutrition({ calories: 500, protein_g: null, fat_g: 10.333 }, 1.5)).toEqual({ calories: 750, protein_g: null, fat_g: 15.5 });
    expect(() => scaleNutrition({}, 0)).toThrow();
  });

  it("sums a multi-food meal and marks incomplete totals", () => {
    const t = sumNutrition([{ calories: 300, protein_g: 10 }, { calories: 200, protein_g: null }]);
    expect(t.values.calories).toBe(500);
    expect(t.values.protein_g).toBe(10);
    expect(t.incomplete).toContain("protein_g");
  });

  it("macro split by energy", () => {
    const s = macroSplit({ protein_g: 25, carbohydrate_g: 50, fat_g: 0 })!;
    expect(s.protein).toBeCloseTo(1 / 3);
  });

  it("blocks unsafe calorie goals and respects under-18 safeguard", () => {
    expect(validateGoals({ category: "custom", calories: 900 }).ok).toBe(false);
    expect(validateGoals({ category: "custom", calories: 1400 }).warnings.length).toBe(1);
    expect(validateGoals({ category: "balanced", calories: 2200 }).ok).toBe(true);
    expect(validateGoals({ category: "balanced", calories: 2200 }, { under18: true }).ok).toBe(false);
    expect(validateGoals({ category: "muscle", protein_g: 140 }, { under18: true }).ok).toBe(true);
  });
});

describe("hours", () => {
  const day = { status: "open", ranges: [{ open: "07:30", close: "15:00" }, { open: "16:00", close: "20:30" }], text: null, note: null };
  it("handles split service", () => {
    expect(openStateAt(day, 8 * 60).state).toBe("open");
    const gap = openStateAt(day, 15 * 60 + 30);
    expect(gap.state).toBe("closed");
    expect(gap.label).toBe("Opens at 4pm");
    expect(openStateAt(day, 21 * 60).label).toBe("Closed for the day");
  });
  it("handles 24 hours, closed and unknown", () => {
    expect(openStateAt({ status: "24hours", ranges: [{ open: "00:00", close: "24:00" }], text: null, note: null }, 3 * 60).label).toBe("Open 24 hours");
    expect(openStateAt({ status: "closed", ranges: [], text: "Closed", note: null }, 600).state).toBe("closed");
    expect(openStateAt(undefined, 600).state).toBe("unknown");
  });
  it("uses the clock it is given, not the sync date", () => {
    const lunch = { status: "open", ranges: [{ open: "11:30", close: "14:00" }], text: null, note: null };
    const closed = { status: "closed", ranges: [], text: "Closed", note: null };
    const days = { "2026-12-13": closed, "2026-12-14": lunch };
    // 12:00 and 15:00 in Toronto (EST, UTC-5) on Dec 14
    expect(openStateOn(days, new Date("2026-12-14T17:00:00Z")).label).toBe("Open until 2pm");
    expect(openStateOn(days, new Date("2026-12-14T20:00:00Z")).label).toBe("Closed for the day");
    // 11:00 pm UTC on Dec 13 is still Dec 13 on campus, which is closed
    expect(openStateOn(days, new Date("2026-12-13T23:00:00Z")).label).toBe("Closed today");
    expect(openStateOn(days, new Date("2026-12-20T17:00:00Z")).state).toBe("unknown");
  });
  it("keeps a late-night range open after midnight", () => {
    const late = { status: "open", ranges: [{ open: "20:00", close: "02:00" }], text: null, note: null };
    const closed = { status: "closed", ranges: [], text: "Closed", note: null };
    const days = { "2026-12-14": late, "2026-12-15": closed };
    expect(openStateOn(days, new Date("2026-12-15T06:00:00Z")).label).toBe("Open until 2am"); // 1 am
    expect(openStateOn(days, new Date("2026-12-15T08:00:00Z")).label).toBe("Closed today"); // 3 am
  });
  it("keeps only the days around today", () => {
    const d = { status: "closed", ranges: [], text: null, note: null };
    const all = Object.fromEntries(["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"].map((k) => [k, d]));
    expect(Object.keys(hoursAround(all, "2026-12-14"))).toEqual(["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"]);
  });
});

describe("nutrition plausibility", () => {
  it("flags batch-sized or impossible official values but not big real meals", () => {
    expect(isNutritionSuspect({ calories: 30721, protein_g: 2222.49 })).toBe(true); // pulled pork taco on the official site
    expect(isNutritionSuspect({ calories: 640, protein_g: 292.48, fat_g: 20, carbohydrate_g: 50 })).toBe(true); // macros exceed energy
    expect(isNutritionSuspect({ calories: 3161, protein_g: 141.5, fat_g: 230, carbohydrate_g: 110 })).toBe(false); // full rack of ribs
    expect(isNutritionSuspect({ calories: 773, protein_g: 24.9, fat_g: 38.8, carbohydrate_g: 80.7 })).toBe(false);
  });

  it("keeps suspect items out of protein rankings", () => {
    const bogus = item({ id: "bogus", nutrition: { protein_g: 2000, calories: 30000 }, nutritionSuspect: true });
    const real = item({ id: "real", nutrition: { protein_g: 40, calories: 700 } });
    expect(recommend([bogus, real], { diets: [], excludeAllergens: [], strict: false, favouriteIds: [], favouriteLocations: [] }, "high_protein").map((r) => r.item.id)).toEqual(["real"]);
  });
});

describe("menu model", () => {
  const off = (over: Partial<RawOffering>): RawOffering => ({
    foodId: "centro-x-1", name: "X", date: "2026-12-10", locationSlug: "centro", locationName: "Centro", station: "Grill", stationSlug: "grill",
    course: "Lunch", servingUnit: "Each", priceCents: 500, nutrition: { calories: 100 }, nutritionBasis: "per_serving",
    menuId: "m", lineId: "l", sourceUrl: "s", fetchedAt: "f", ...over,
  });
  it("merges duplicate offerings and maps meal periods", () => {
    const items = buildMenuItems([off({}), off({ course: "Dinner", station: "Grill 2" })], {});
    expect(items).toHaveLength(1);
    expect(items[0].mealPeriods.sort()).toEqual(["dinner", "lunch"]);
    expect(items[0].stations).toEqual(["Grill", "Grill 2"]);
    expect(items[0].allergenStatus).toBe("unknown");
    expect(mealPeriodForCourse("Brunch @ Global Fusion")).toBe("breakfast");
  });
  it("uses label data and distinguishes declared-none from unknown", () => {
    const food: RawFood = {
      id: "centro-x-1", name: "X", locationSlug: "centro", servingUnit: "Each", firstSeen: "2026-12-01", lastSeen: "2026-12-10", stations: [], priceHistory: [],
      label: { status: "official", allergensDeclaredNone: true, servingText: null, ingredients: "Water", allergens: [], rawAllergens: ["None"], unrecognizedAllergens: [], dietaryTags: ["vegan"], rawTags: ["Vegan"], unrecognizedTags: [], fetchedAt: "x" },
    };
    const [it] = buildMenuItems([off({})], { "centro-x-1": food });
    expect(it.allergenStatus).toBe("declared_none");
    expect(it.dietaryTags).toEqual(["vegan"]);
  });
});

describe("recommendations", () => {
  const prefs = { diets: [], excludeAllergens: [], strict: false, favouriteIds: [], favouriteLocations: [] };
  it("never recommends items conflicting with strict restrictions", () => {
    const items = [
      item({ id: "milky", allergens: ["milk"], allergenStatus: "official" }),
      item({ id: "unknown", allergenStatus: "unknown", labelStatus: "unknown" }),
      item({ id: "safe", allergenStatus: "declared_none" }),
    ];
    const r = recommend(items, { ...prefs, excludeAllergens: ["milk"], strict: true }, "for_you");
    expect(r.map((x) => x.item.id)).toEqual(["safe"]);
  });
  it("explains why and respects the budget", () => {
    const items = [item({ id: "cheap", priceCents: 600 }), item({ id: "pricey", priceCents: 1600 })];
    const r = recommend(items, prefs, "within_budget", { budgetCents: 1000 });
    expect(r.map((x) => x.item.id)).toEqual(["cheap"]);
    expect(r[0].reasons.join(" ")).toMatch(/Fits today's remaining budget/);
  });
  it("best value ranks protein per dollar", () => {
    const items = [item({ id: "lo", priceCents: 1000, nutrition: { protein_g: 10 } }), item({ id: "hi", priceCents: 500, nutrition: { protein_g: 30 } })];
    expect(recommend(items, prefs, "best_value")[0].item.id).toBe("hi");
  });
  it("try something new skips tried dishes and sides, and reshuffles by day", () => {
    const items = Array.from({ length: 20 }, (_, n) => item({ id: `d${n}`, priceCents: 900, nutrition: { calories: 600 } }));
    items.push(item({ id: "gravy", priceCents: 150, nutrition: { calories: 80 } }));
    const ids = (today: string) => recommend(items, prefs, "new_to_try", { triedIds: ["d0"], today, limit: 20 }).map((r) => r.item.id);
    const a = ids("2026-12-20");
    expect(a).not.toContain("d0");
    expect(a).not.toContain("gravy");
    expect(a).toEqual(ids("2026-12-20"));
    expect(a).not.toEqual(ids("2026-12-21"));
  });
});
