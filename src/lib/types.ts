export type NutrientKey =
  | "calories"
  | "fat_g"
  | "saturated_fat_g"
  | "trans_fat_g"
  | "cholesterol_mg"
  | "sodium_mg"
  | "carbohydrate_g"
  | "fibre_g"
  | "sugar_g"
  | "protein_g"
  | "vitamin_c_mg"
  | "calcium_mg"
  | "iron_mg";

export type Nutrition = Partial<Record<NutrientKey, number | null>>;

export const ALLERGENS = [
  "sesame",
  "soy",
  "peanuts",
  "mustard",
  "milk",
  "wheat",
  "fish",
  "eggs",
  "tree_nuts",
  "gluten",
  "shellfish",
  "sulphites",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const DIETARY_TAGS = ["halal", "vegetarian", "vegan", "gluten_free", "kosher"] as const;
export type DietaryTag = (typeof DIETARY_TAGS)[number];

/** Where a piece of dietary/allergen information came from. */
export type InfoStatus = "official" | "community" | "unknown" | "conflicting";

export interface PricePoint {
  date: string;
  priceCents: number;
}

export interface OfficialLabel {
  status: "official";
  allergensDeclaredNone: boolean;
  servingText: string | null;
  ingredients: string | null;
  allergens: Allergen[];
  rawAllergens: string[];
  unrecognizedAllergens: string[];
  dietaryTags: DietaryTag[];
  rawTags: string[];
  unrecognizedTags: string[];
  fetchedAt: string;
}

/** Raw offering row as written by the ingestion pipeline. */
export interface RawOffering {
  foodId: string;
  name: string;
  date: string;
  locationSlug: string;
  locationName: string;
  station: string;
  stationSlug: string;
  course: string | null;
  servingUnit: string | null;
  priceCents: number | null;
  nutrition: Nutrition;
  nutritionBasis: "per_serving";
  menuId: string;
  lineId: string;
  sourceUrl: string;
  fetchedAt: string;
}

export interface RawFood {
  id: string;
  name: string;
  locationSlug: string;
  servingUnit: string | null;
  firstSeen: string;
  lastSeen: string;
  stations: string[];
  priceHistory: PricePoint[];
  latestNutrition?: Nutrition;
  label: OfficialLabel | null;
}

export type MealPeriod = "breakfast" | "lunch" | "dinner" | "late_night" | "all_day";

/** A food item as offered on a given date, merged with its catalogue record. */
export interface MenuItem {
  id: string;
  name: string;
  date: string;
  locationSlug: string;
  locationName: string;
  stations: string[];
  courses: string[];
  mealPeriods: MealPeriod[];
  servingUnit: string | null;
  servingText: string | null;
  priceCents: number | null;
  nutrition: Nutrition;
  ingredients: string | null;
  allergens: Allergen[];
  allergenStatus: "official" | "declared_none" | "unknown";
  dietaryTags: DietaryTag[];
  extraTags: string[];
  labelStatus: "official" | "unknown";
  /** Official nutrition is internally inconsistent (e.g. a whole batch entered as one serving). */
  nutritionSuspect: boolean;
  sourceUrl: string;
  fetchedAt: string;
  firstSeen: string;
  lastSeen: string;
  priceHistory: PricePoint[];
}

export interface RatingStats {
  foodId: string;
  reviewCount: number;
  avgOverall: number | null;
  avgTaste: number | null;
  avgPortion: number | null;
  avgValue: number | null;
  photoCount: number;
  distribution: [number, number, number, number, number];
}

export interface DayHours {
  status: string;
  ranges: { open: string; close: string }[];
  text: string | null;
  note: string | null;
}

export interface IngestionRun {
  startedAt: string;
  finishedAt?: string;
  status: "running" | "success" | "partial" | "failed";
  dates: { date: string; status: string; offerings?: number; error?: string }[];
  errors: string[];
  newFoods: number;
  offerings: number;
  labelsFetched: number;
  requests: number;
  /** GitHub Actions run that did the sync (recorded from 2026-12-13). */
  runUrl?: string | null;
}
