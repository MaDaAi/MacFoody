import { describe, expect, it } from "vitest";

import { applyFilters, paramsFromSpec, proteinPerDollar, specFromParams } from "@/lib/filters";
import type { RatingStats } from "@/lib/types";
import { item } from "./fixtures";

const halalChicken = item({ id: "a", name: "Halal Chicken Bowl", dietaryTags: ["halal"], allergens: ["soy"], allergenStatus: "official", priceCents: 1099, nutrition: { protein_g: 35, calories: 700 } });
const veganTofu = item({ id: "b", name: "Tofu Stir Fry", dietaryTags: ["vegan", "vegetarian"], allergens: ["soy", "wheat"], allergenStatus: "official", priceCents: 799, nutrition: { protein_g: 18, calories: 520 } });
const unknownLabel = item({ id: "c", name: "Mystery Wrap", dietaryTags: [], allergens: [], allergenStatus: "unknown", labelStatus: "unknown", priceCents: null, nutrition: { protein_g: null } });
const halalNamed = item({ id: "d", name: "Halal-Style Shawarma", dietaryTags: [], allergenStatus: "declared_none", priceCents: 1299, nutrition: { protein_g: 40 } });
const all = [halalChicken, veganTofu, unknownLabel, halalNamed];
const ids = (r: { item: { id: string } }[]) => r.map((x) => x.item.id).sort();

describe("dietary filters", () => {
  it("matches only official tags and never infers from the name", () => {
    expect(ids(applyFilters(all, { diets: ["halal"] }))).toEqual(["a"]);
  });

  it("requires every selected diet (AND semantics)", () => {
    expect(ids(applyFilters(all, { diets: ["vegan", "vegetarian"] }))).toEqual(["b"]);
    expect(ids(applyFilters(all, { diets: ["vegan", "halal"] }))).toEqual([]);
  });
});

describe("excluded diets", () => {
  it("hides dishes officially labelled with an excluded diet", () => {
    expect(ids(applyFilters(all, { excludeDiets: ["halal"] }))).toEqual(["b", "c", "d"]);
  });

  it("warns about unlabelled dishes, and hides them in strict mode", () => {
    const r = applyFilters(all, { excludeDiets: ["halal"] });
    expect(r.find((x) => x.item.id === "c")?.warnings.join(" ")).toMatch(/may still be one you excluded/);
    expect(ids(applyFilters(all, { excludeDiets: ["halal"], strict: true }))).toEqual(["b", "d"]);
  });

  it("round-trips through the URL", () => {
    expect(specFromParams(Object.fromEntries(paramsFromSpec({ excludeDiets: ["halal", "vegan"] }))).excludeDiets).toEqual(["halal", "vegan"]);
  });
});

describe("allergen exclusions", () => {
  it("removes items whose official label lists the allergen", () => {
    expect(ids(applyFilters(all, { excludeAllergens: ["soy"] }))).toEqual(["c", "d"]);
  });

  it("keeps unknown-allergen items with a warning in normal mode", () => {
    const r = applyFilters(all, { excludeAllergens: ["milk"] });
    const unknown = r.find((x) => x.item.id === "c")!;
    expect(unknown.warnings[0]).toMatch(/not available/);
  });

  it("drops unknown-allergen items in strict mode", () => {
    expect(ids(applyFilters(all, { excludeAllergens: ["milk"], strict: true }))).toEqual(["a", "b", "d"]);
  });

  it("combines diet, allergen, price and nutrient filters", () => {
    const r = applyFilters(all, { diets: ["vegetarian"], excludeAllergens: ["peanuts"], priceMaxCents: 1000, ranges: { protein_g: { min: 15 } } });
    expect(ids(r)).toEqual(["b"]);
  });
});

describe("numeric filters", () => {
  it("never lets unknown values satisfy a range", () => {
    expect(ids(applyFilters(all, { ranges: { protein_g: { min: 0 } } }))).toEqual(["a", "b", "d"]);
    expect(ids(applyFilters(all, { priceMaxCents: 100000 }))).toEqual(["a", "b", "d"]);
  });

  it("filters by min/max", () => {
    expect(ids(applyFilters(all, { ranges: { calories: { max: 600 } } }))).toEqual(["b"]);
    expect(ids(applyFilters(all, { priceMinCents: 1000, priceMaxCents: 1200 }))).toEqual(["a"]);
  });

  it("computes protein per dollar", () => {
    expect(proteinPerDollar(veganTofu)).toBeCloseTo(18 / 7.99);
    expect(proteinPerDollar(unknownLabel)).toBeNull();
  });
});

describe("sorting and search", () => {
  it("text search requires every term", () => {
    expect(ids(applyFilters(all, { q: "chicken bowl" }))).toEqual(["a"]);
    expect(ids(applyFilters(all, { q: "chicken pizza" }))).toEqual([]);
  });

  it("sorts by price with unknowns last", () => {
    expect(applyFilters(all, { sort: "price_asc" }).map((x) => x.item.id)).toEqual(["b", "a", "d", "c"]);
  });

  it("rating sort is confidence-aware", () => {
    const ratings = new Map<string, RatingStats>([
      ["a", { foodId: "a", reviewCount: 1, avgOverall: 5, avgTaste: null, avgPortion: null, avgValue: null, photoCount: 0, distribution: [0, 0, 0, 0, 1] }],
      ["b", { foodId: "b", reviewCount: 200, avgOverall: 4.6, avgTaste: null, avgPortion: null, avgValue: null, photoCount: 3, distribution: [0, 0, 10, 60, 130] }],
    ]);
    const order = applyFilters(all, { sort: "rating" }, ratings).map((x) => x.item.id);
    expect(order.slice(0, 2)).toEqual(["b", "a"]);
    expect(ids(applyFilters(all, { hasPhotos: true }, ratings))).toEqual(["b"]);
  });
});

describe("URL round trip", () => {
  it("preserves a spec through query params", () => {
    const spec = { q: "bowl", diets: ["halal" as const], excludeAllergens: ["milk" as const], strict: true, priceMaxCents: 1250, ranges: { protein_g: { min: 30 } }, sort: "price_asc" as const };
    const parsed = specFromParams(Object.fromEntries(paramsFromSpec(spec)));
    expect(parsed).toMatchObject(spec);
  });

  it("ignores junk sort values", () => {
    expect(specFromParams({ sort: "drop table" }).sort).toBeUndefined();
  });
});
