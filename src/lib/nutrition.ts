/**
 * Nutrition diary math and goal safeguards.
 *
 * MacFoody is not a medical app. Goals are user-defined; we block or warn on
 * targets that could encourage unsafe restriction.
 */
import type { NutrientKey, Nutrition } from "./types";

export const TRACKED: NutrientKey[] = [
  "calories",
  "protein_g",
  "carbohydrate_g",
  "fat_g",
  "fibre_g",
  "sugar_g",
  "sodium_mg",
  "saturated_fat_g",
  "cholesterol_mg",
  "calcium_mg",
  "iron_mg",
  "vitamin_c_mg",
];

export const NUTRIENT_LABELS: Record<NutrientKey, { label: string; unit: string }> = {
  calories: { label: "Calories", unit: "kcal" },
  protein_g: { label: "Protein", unit: "g" },
  carbohydrate_g: { label: "Carbs", unit: "g" },
  fat_g: { label: "Fat", unit: "g" },
  saturated_fat_g: { label: "Saturated fat", unit: "g" },
  trans_fat_g: { label: "Trans fat", unit: "g" },
  fibre_g: { label: "Fibre", unit: "g" },
  sugar_g: { label: "Sugar", unit: "g" },
  sodium_mg: { label: "Sodium", unit: "mg" },
  cholesterol_mg: { label: "Cholesterol", unit: "mg" },
  calcium_mg: { label: "Calcium", unit: "mg" },
  iron_mg: { label: "Iron", unit: "mg" },
  vitamin_c_mg: { label: "Vitamin C", unit: "mg" },
};

/** Scale per-serving nutrition by a serving multiplier (e.g. 0.5, 1, 2). Null stays null. */
export function scaleNutrition(n: Nutrition, servings: number): Nutrition {
  if (!(servings > 0) || !Number.isFinite(servings)) throw new Error("servings must be a positive number");
  const out: Nutrition = {};
  for (const [k, v] of Object.entries(n) as [NutrientKey, number | null | undefined][]) {
    out[k] = v == null ? null : Math.round(v * servings * 100) / 100;
  }
  return out;
}

export interface Totals {
  values: Partial<Record<NutrientKey, number>>;
  /** Nutrients for which at least one entry had no data, so the total is a lower bound. */
  incomplete: NutrientKey[];
}

export function sumNutrition(entries: Nutrition[]): Totals {
  const values: Partial<Record<NutrientKey, number>> = {};
  const incomplete = new Set<NutrientKey>();
  for (const key of TRACKED) {
    let total = 0;
    let any = false;
    for (const e of entries) {
      const v = e[key];
      if (v == null) incomplete.add(key);
      else {
        total += v;
        any = true;
      }
    }
    if (any) values[key] = Math.round(total * 100) / 100;
  }
  return { values, incomplete: entries.length ? [...incomplete] : [] };
}

/** Macro energy split (protein/carbs 4 kcal/g, fat 9 kcal/g). */
export function macroSplit(n: Partial<Record<NutrientKey, number | null>>): { protein: number; carbs: number; fat: number } | null {
  const p = (n.protein_g ?? 0) * 4;
  const c = (n.carbohydrate_g ?? 0) * 4;
  const f = (n.fat_g ?? 0) * 9;
  const total = p + c + f;
  if (total <= 0) return null;
  return { protein: p / total, carbs: c / total, fat: f / total };
}

export type GoalCategory = "maintain" | "muscle" | "athletic" | "balanced" | "custom";

export interface NutritionGoals {
  category: GoalCategory;
  calories?: number | null;
  protein_g?: number | null;
  carbohydrate_g?: number | null;
  fat_g?: number | null;
  fibre_g?: number | null;
  sodium_mg?: number | null;
  sugar_g?: number | null;
}

export interface GoalValidation {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export const MIN_CALORIE_GOAL = 1200;
export const LOW_CALORIE_WARNING = 1600;

export function validateGoals(g: NutritionGoals, opts: { under18?: boolean } = {}): GoalValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (opts.under18 && g.calories != null) {
    errors.push("Calorie targets are turned off for users under 18. Track meals freely, or talk to a doctor or registered dietitian about your needs.");
  }
  if (g.calories != null) {
    if (!Number.isFinite(g.calories) || g.calories <= 0) errors.push("Enter a positive calorie goal or leave it blank.");
    else if (g.calories < MIN_CALORIE_GOAL)
      errors.push(
        `MacFoody doesn't support calorie goals below ${MIN_CALORIE_GOAL} kcal. Very low intake can be unsafe; a registered dietitian can help you set a target.`,
      );
    else if (g.calories < LOW_CALORIE_WARNING)
      warnings.push("This is a low calorie goal for most students. Consider checking it with a health professional.");
    else if (g.calories > 6000) warnings.push("That's a very high calorie goal. Double-check the number.");
  }
  if (g.protein_g != null && (g.protein_g < 0 || g.protein_g > 400)) errors.push("Protein goal must be between 0 and 400 g.");
  if (g.sodium_mg != null && g.sodium_mg < 0) errors.push("Sodium goal can't be negative.");
  for (const k of ["carbohydrate_g", "fat_g", "fibre_g", "sugar_g"] as const) {
    const v = g[k];
    if (v != null && (v < 0 || v > 2000)) errors.push(`${NUTRIENT_LABELS[k].label} goal is out of range.`);
  }
  return { ok: errors.length === 0, errors, warnings };
}

/** Progress as a 0..1+ fraction, or null when there's no goal. */
export function progress(value: number | undefined, goal: number | null | undefined): number | null {
  if (goal == null || goal <= 0) return null;
  return (value ?? 0) / goal;
}
