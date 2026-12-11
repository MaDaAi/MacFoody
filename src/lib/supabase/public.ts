import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { RatingStats } from "../types";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./config";

let anon: SupabaseClient | null = null;

/** Cookie-less anonymous client for public, cacheable reads. */
export function getPublicSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  anon ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  return anon;
}

interface StatsRow {
  food_id: string;
  review_count: number;
  avg_overall: number | null;
  avg_taste: number | null;
  avg_portion: number | null;
  avg_value: number | null;
  photo_count: number;
  stars_1: number;
  stars_2: number;
  stars_3: number;
  stars_4: number;
  stars_5: number;
}

/** Community rating stats from the public `food_rating_stats` view. */
export async function getRatingStats(foodIds?: string[]): Promise<Map<string, RatingStats>> {
  const sb = getPublicSupabase();
  const map = new Map<string, RatingStats>();
  if (!sb) return map;
  let query = sb.from("food_rating_stats").select("*");
  if (foodIds && foodIds.length <= 300) query = query.in("food_id", foodIds);
  const { data, error } = await query.limit(5000);
  if (error || !data) return map;
  for (const r of data as StatsRow[]) {
    map.set(r.food_id, {
      foodId: r.food_id,
      reviewCount: r.review_count,
      avgOverall: r.avg_overall,
      avgTaste: r.avg_taste,
      avgPortion: r.avg_portion,
      avgValue: r.avg_value,
      photoCount: r.photo_count,
      distribution: [r.stars_1, r.stars_2, r.stars_3, r.stars_4, r.stars_5],
    });
  }
  return map;
}
