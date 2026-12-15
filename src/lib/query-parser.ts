/**
 * Deterministic natural-language search.
 *
 * Turns queries like "halal meals under $12 at Centro" into a FilterSpec plus
 * human-readable explanations. No paid AI service is involved.
 */
import type { FilterSpec, SortKey } from "./filters";
import { LOCATIONS, BUILDINGS } from "./locations";
import type { Allergen, DietaryTag, MealPeriod } from "./types";

export interface ParsedQuery {
  spec: FilterSpec;
  date?: "today" | "tomorrow";
  openNow?: boolean;
  nearBuilding?: string;
  withinDailyBudget?: boolean;
  explanations: string[];
}

const DIET_WORDS: [RegExp, DietaryTag, string][] = [
  [/\bhalal\b/, "halal", "officially Halal"],
  [/\bvegan\b/, "vegan", "officially Vegan"],
  [/\bvegetarian\b|\bveggie\b/, "vegetarian", "officially Vegetarian"],
  [/\bgluten[- ]?free\b|\bgf\b/, "gluten_free", "officially Gluten Free"],
  [/\bkosher\b/, "kosher", "officially Kosher"],
];

const ALLERGEN_WORDS: Record<string, Allergen[]> = {
  dairy: ["milk"],
  milk: ["milk"],
  lactose: ["milk"],
  egg: ["eggs"],
  eggs: ["eggs"],
  peanut: ["peanuts"],
  peanuts: ["peanuts"],
  nut: ["tree_nuts", "peanuts"],
  nuts: ["tree_nuts", "peanuts"],
  soy: ["soy"],
  sesame: ["sesame"],
  fish: ["fish"],
  shellfish: ["shellfish"],
  wheat: ["wheat"],
  mustard: ["mustard"],
  sulphites: ["sulphites"],
  sulfites: ["sulphites"],
};

const LOCATION_ALIASES: [RegExp, string][] = [
  ...LOCATIONS.filter((l) => l.hasOfficialMenu).map(
    (l) => [new RegExp(`\\b${l.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/é/g, "[eé]")}\\b`), l.slug] as [RegExp, string],
  ),
  [/\bmkr\b|\bbistro @ mkr\b|\bthe bistro\b/, "bistro-mkr"],
  [/\bbistro[- ]2[- ]go\b|\bb2g\b|\bbtg\b/, "bistro-2-go"],
  [/\blah\b|\blincoln alexander\b/, "lincoln-alexander-hall"],
  [/\bpiazza\b/, "la-piazza"],
  [/\breactor\b/, "reactor-cafe"],
  [/\beco ?bean\b/, "ecobean"],
  [/\biahs\b/, "iahs-cafe"],
  [/\bcafe one\b|\bcafé one\b/, "cafe-one"],
];

const MONEY = String.raw`\$?\s*(\d+(?:\.\d{1,2})?)\s*(?:dollars|bucks|\$)?`;

export function parseQuery(input: string): ParsedQuery {
  let text = ` ${input.toLowerCase().replace(/\s+/g, " ")} `;
  const spec: FilterSpec = { ranges: {} };
  const explanations: string[] = [];
  const result: ParsedQuery = { spec, explanations };
  const consume = (re: RegExp) => {
    text = text.replace(re, " ");
  };

  // Price
  let m = text.match(new RegExp(String.raw`\b(?:under|below|less than|cheaper than|max|at most|<)\s*${MONEY}`));
  if (m) {
    spec.priceMaxCents = Math.round(Number(m[1]) * 100);
    explanations.push(`costs at most $${Number(m[1]).toFixed(2)}`);
    consume(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  m = text.match(new RegExp(String.raw`\b(?:over|above|more than|at least)\s*\$\s*(\d+(?:\.\d{1,2})?)`));
  if (m) {
    spec.priceMinCents = Math.round(Number(m[1]) * 100);
    explanations.push(`costs at least $${Number(m[1]).toFixed(2)}`);
    consume(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  // Protein / calories
  m = text.match(/\b(?:at least|min(?:imum)?|over|more than|>=?)?\s*(\d+)\s*(?:g|grams?)\s*(?:of\s+)?protein\b/);
  if (m) {
    spec.ranges!.protein_g = { min: Number(m[1]) };
    explanations.push(`has at least ${m[1]} g protein`);
    consume(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  } else if (/\bhigh[- ]protein\b|\bprotein[- ]packed\b/.test(text)) {
    spec.ranges!.protein_g = { min: 25 };
    explanations.push("has at least 25 g protein");
    consume(/\bhigh[- ]protein\b|\bprotein[- ]packed\b/);
  }
  m = text.match(/\b(?:under|below|less than|at most|max)\s*(\d+)\s*(?:cal(?:ories)?|kcal)\b/);
  if (m) {
    spec.ranges!.calories = { max: Number(m[1]) };
    explanations.push(`has at most ${m[1]} calories`);
    consume(new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  // Allergen exclusions ("no milk", "without peanuts", "dairy-free", "nut free")
  const excluded = new Set<Allergen>();
  for (const [word, allergens] of Object.entries(ALLERGEN_WORDS)) {
    const re = new RegExp(String.raw`\b(?:no|without|free of)\s+${word}\b|\b${word}[- ]free\b`);
    if (re.test(text)) {
      allergens.forEach((a) => excluded.add(a));
      consume(re);
    }
  }
  if (excluded.size) {
    spec.excludeAllergens = [...excluded];
    explanations.push(`excludes items officially listing ${[...excluded].join(", ").replace(/_/g, " ")}`);
  }

  // Excluded diets ("non-halal", "not halal", "no halal"), before plain diet words
  const notDiets: DietaryTag[] = [];
  for (const [re, tag, label] of DIET_WORDS) {
    const neg = new RegExp(String.raw`\b(?:non|not|no)[- ]?(?:${re.source})`);
    if (neg.test(text)) {
      notDiets.push(tag);
      explanations.push(`not ${label.replace(/^officially /, "")}`);
      consume(neg);
    }
  }
  if (notDiets.length) spec.excludeDiets = notDiets;

  // Diets (after allergen phrases so "gluten-free" isn't read as an allergen)
  const diets: DietaryTag[] = [];
  for (const [re, tag, label] of DIET_WORDS) {
    if (re.test(text)) {
      diets.push(tag);
      explanations.push(label);
      consume(re);
    }
  }
  if (diets.length) spec.diets = diets;

  // Locations
  const near = text.match(/\bnear\s+(?:my\s+)?([a-z0-9 .'-]+?)(?:\s+(?:today|tomorrow|under|with|that|and)\b|\s*$)/);
  if (near) {
    const target = near[1].trim();
    const b = BUILDINGS.find(
      (bb) => bb.code.toLowerCase() === target || bb.name.toLowerCase().includes(target),
    );
    if (b) {
      result.nearBuilding = b.code;
      explanations.push(`sorted by distance from ${b.name}`);
      consume(new RegExp(String.raw`\bnear\s+(?:my\s+)?${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    } else if (/\bresidence|\bres\b|\bdorm/.test(target)) {
      explanations.push("pick your residence building to sort by distance");
      consume(/\bnear\s+(?:my\s+)?(?:residence|res|dorm)\b/);
    }
  }
  const locs = new Set<string>();
  for (const [re, slug] of LOCATION_ALIASES) {
    if (re.test(text)) {
      locs.add(slug);
      consume(re);
    }
  }
  if (locs.size) {
    spec.locations = [...locs];
    explanations.push(`at ${[...locs].map((s) => LOCATIONS.find((l) => l.slug === s)?.name ?? s).join(" or ")}`);
  }

  // Meal periods
  const periods: MealPeriod[] = [];
  for (const p of ["breakfast", "lunch", "dinner"] as const) {
    if (new RegExp(`\\b${p}\\b`).test(text)) {
      periods.push(p);
      consume(new RegExp(`\\b${p}\\b`));
    }
  }
  if (periods.length) {
    spec.periods = periods;
    explanations.push(`served at ${periods.join(" or ")}`);
  }

  // Dates / open now / budget
  if (/\btomorrow\b/.test(text)) {
    result.date = "tomorrow";
    explanations.push("on tomorrow's menu");
  } else if (/\btoday\b/.test(text)) {
    result.date = "today";
  }
  if (/\bopen now\b|\bright now\b/.test(text)) {
    result.openNow = true;
    explanations.push("location is open now");
  }
  if (/\b(?:within|in|fits?)\s+(?:my\s+)?(?:remaining\s+)?(?:daily\s+)?budget\b|\bcan i (?:buy|afford)\b|\bafford\b/.test(text)) {
    result.withinDailyBudget = true;
    explanations.push("fits your remaining daily budget");
  }

  // Sorting intent
  let sort: SortKey | undefined;
  if (/\b(?:highest|top)[- ]rated\b|\bbest rated\b|\bmost popular\b/.test(text)) sort = "rating";
  else if (/\bbest value\b|\bprotein per dollar\b|\bvalue\b/.test(text)) sort = "protein_per_dollar";
  else if (/\bcheapest\b|\blowest price\b|\baffordable\b|\bbudget\b/.test(text)) sort = "price_asc";
  else if (/\bmost protein\b|\bhighest protein\b/.test(text)) sort = "protein_desc";
  if (sort) spec.sort = sort;

  // Remaining free text: drop filler words.
  const STOP = new Set(
    "show me find what can i eat get the a an any some meals meal food foods options option items item with that are is at in on for of today tomorrow open now right highest top rated best most popular value cheapest lowest price affordable budget daily remaining my within buy afford and or near available".split(
      " ",
    ),
  );
  const leftover = text
    .replace(/[?!.,]/g, " ")
    .split(" ")
    .filter((w) => w && !STOP.has(w))
    .join(" ")
    .trim();
  if (leftover) spec.q = leftover;
  return result;
}
