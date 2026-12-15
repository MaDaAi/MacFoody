"use client";

/**
 * Private, on-device storage for the tracker, favourites and preferences.
 *
 * Financial and nutrition records never leave the device unless the user
 * explicitly exports them. Everything is versioned so the format can migrate.
 */
import { useSyncExternalStore } from "react";

import type { Allocation, Balances, BudgetMode, PaymentMethod, Schedule } from "./budget";
import type { Cents } from "./money";
import type { NutritionGoals } from "./nutrition";
import type { Allergen, DietaryTag, Nutrition } from "./types";

export const STORAGE_KEY = "macfoody:v1";
export const STORE_VERSION = 1;

export type Theme = "system" | "light" | "dark";
export type DiaryMeal = "breakfast" | "lunch" | "dinner" | "snack" | string;

export interface Prefs {
  theme: Theme;
  hideCalories: boolean;
  nutritionEnabled: boolean;
  under18: boolean;
  diets: DietaryTag[];
  /** Diet labels the user does not eat (e.g. halal): dishes officially carrying them are hidden. */
  excludeDiets: DietaryTag[];
  excludeAllergens: Allergen[];
  strict: boolean;
  favouriteLocations: string[];
  building: string | null;
  proteinFocus: boolean;
  maxPriceCents: Cents | null;
  view: "grid" | "list";
  notifications: Record<NotificationCategory, boolean>;
}

export type NotificationCategory =
  | "favourite_returns"
  | "new_matching_meals"
  | "low_balance"
  | "over_budget"
  | "schedule_changes"
  | "review_replies"
  | "helpful_votes"
  | "community_updates";

export interface FoodRef {
  foodId?: string;
  name: string;
  locationSlug?: string;
  locationName?: string;
}

export interface TxItem extends FoodRef {
  priceCents: Cents;
  qty: number;
}

export interface Transaction {
  id: string;
  at: string;
  locationSlug?: string;
  locationName?: string;
  items: TxItem[];
  listedCents: Cents;
  method: PaymentMethod;
  taxable: boolean;
  allocation: Allocation;
  policyId: string;
  category: "meal" | "snack" | "drink" | "grocery" | "other";
  notes?: string;
}

export interface DiaryEntry extends FoodRef {
  id: string;
  date: string;
  meal: DiaryMeal;
  servings: number;
  /** Snapshot per serving at the time of logging; never updated later. */
  perServing: Nutrition;
  nutrition: Nutrition;
  source: "campus" | "custom" | "saved_meal";
  loggedAt: string;
}

export interface CustomFood {
  id: string;
  name: string;
  servingText: string;
  nutrition: Nutrition;
  priceCents?: Cents | null;
}

export interface SavedMeal {
  id: string;
  name: string;
  items: { ref: FoodRef; servings: number; perServing: Nutrition; priceCents?: Cents | null }[];
}

export interface BudgetSetup {
  planType: "residence" | "commuter" | "custom";
  planCode: string | null;
  /** Balances as of `balancesAsOf`. Transactions after that date are deducted. */
  balances: Balances;
  balancesAsOf: string;
  schedule: Schedule;
  reserveCents: Cents;
  savingsGoalCents: Cents;
  mode: BudgetMode;
  weeklyBudgetCents: Cents | null;
  customBudgetCents: Cents | null;
}

export interface Store {
  v: number;
  prefs: Prefs;
  favourites: Record<string, FoodRef & { addedAt: string }>;
  presets: { id: string; name: string; query: string }[];
  budget: BudgetSetup | null;
  transactions: Transaction[];
  diary: DiaryEntry[];
  customFoods: CustomFood[];
  savedMeals: SavedMeal[];
  goals: NutritionGoals;
  comparisons: { id: string; name: string; ids: string[] }[];
  compareTray: string[];
  dismissed: string[];
}

export const DEFAULT_PREFS: Prefs = {
  theme: "system",
  hideCalories: false,
  nutritionEnabled: true,
  under18: false,
  diets: [],
  excludeDiets: [],
  excludeAllergens: [],
  strict: false,
  favouriteLocations: [],
  building: null,
  proteinFocus: false,
  maxPriceCents: null,
  view: "grid",
  notifications: {
    favourite_returns: true,
    new_matching_meals: false,
    low_balance: true,
    over_budget: true,
    schedule_changes: false,
    review_replies: true,
    helpful_votes: false,
    community_updates: false,
  },
};

export function emptyStore(): Store {
  return {
    v: STORE_VERSION,
    prefs: DEFAULT_PREFS,
    favourites: {},
    presets: [],
    budget: null,
    transactions: [],
    diary: [],
    customFoods: [],
    savedMeals: [],
    goals: { category: "balanced" },
    comparisons: [],
    compareTray: [],
    dismissed: [],
  };
}

/** Accepts unknown JSON (e.g. an imported backup) and returns a safe Store. */
export function migrate(raw: unknown): Store {
  const base = emptyStore();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<Store>;
  return {
    ...base,
    ...r,
    v: STORE_VERSION,
    prefs: { ...DEFAULT_PREFS, ...(r.prefs ?? {}), notifications: { ...DEFAULT_PREFS.notifications, ...(r.prefs?.notifications ?? {}) } },
    favourites: r.favourites ?? {},
    transactions: Array.isArray(r.transactions) ? r.transactions : [],
    diary: Array.isArray(r.diary) ? r.diary : [],
    customFoods: Array.isArray(r.customFoods) ? r.customFoods : [],
    savedMeals: Array.isArray(r.savedMeals) ? r.savedMeals : [],
    presets: Array.isArray(r.presets) ? r.presets : [],
    comparisons: Array.isArray(r.comparisons) ? r.comparisons : [],
    compareTray: Array.isArray(r.compareTray) ? r.compareTray.slice(0, 4) : [],
    dismissed: Array.isArray(r.dismissed) ? r.dismissed : [],
  };
}

let cache: Store | null = null;
const listeners = new Set<() => void>();
const SERVER_SNAPSHOT = emptyStore();

function read(): Store {
  if (cache) return cache;
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    cache = migrate(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    cache = emptyStore();
  }
  return cache;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function getStore(): Store {
  return read();
}

export function setStore(updater: (s: Store) => Store): void {
  const next = updater(read());
  cache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked (private mode). Keep the in-memory copy.
  }
  listeners.forEach((l) => l());
}

export function useStore(): Store {
  return useSyncExternalStore(subscribe, read, () => SERVER_SNAPSHOT);
}

/** True after hydration; use to avoid rendering stale server defaults. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function clearStore(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  cache = emptyStore();
  listeners.forEach((l) => l());
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function updatePrefs(patch: Partial<Prefs>): void {
  setStore((s) => ({ ...s, prefs: { ...s.prefs, ...patch } }));
}

export function toggleFavourite(ref: FoodRef & { foodId: string }): void {
  setStore((s) => {
    const favourites = { ...s.favourites };
    if (favourites[ref.foodId]) delete favourites[ref.foodId];
    else favourites[ref.foodId] = { ...ref, addedAt: new Date().toISOString() };
    return { ...s, favourites };
  });
}

export function toggleCompare(id: string): void {
  setStore((s) => {
    const has = s.compareTray.includes(id);
    const tray = has ? s.compareTray.filter((x) => x !== id) : [...s.compareTray, id].slice(-4);
    return { ...s, compareTray: tray };
  });
}
