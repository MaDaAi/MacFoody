import { NextResponse, type NextRequest } from "next/server";

import { clientKey, isSameOrigin, rateLimit, tooManyRequests } from "@/lib/security";
import { getMenuDay } from "@/lib/data";
import { recommend, type RecCategory } from "@/lib/recommend";
import { getRatingStats } from "@/lib/supabase/public";
import { ALLERGENS, DIETARY_TAGS, type Allergen, type DietaryTag } from "@/lib/types";

const CATEGORIES: RecCategory[] = ["for_you", "best_value", "top_rated", "affordable", "high_protein", "new_to_try", "within_budget"];

function list(v: unknown, max = 50): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((s): s is string => typeof s === "string" && s.length > 0 && s.length <= 80).slice(0, max);
}

/**
 * Personalised recommendations. Preferences arrive in the POST body (never the URL, so they stay out of
 * hosting request logs) and are never stored on the server.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!rateLimit(`recommend:${clientKey(req)}`, 60, 60_000)) return tooManyRequests();
  const raw = await req.text();
  if (raw.length > 32_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  let p: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    p = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const category = (typeof p.cat === "string" ? p.cat : "for_you") as RecCategory;
  if (!CATEGORIES.includes(category)) return NextResponse.json({ error: "unknown category" }, { status: 400 });
  const budgetCents = typeof p.budget === "number" && Number.isInteger(p.budget) && p.budget >= 0 && p.budget <= 999_999 ? p.budget : null;

  const day = await getMenuDay();
  const ratings = await getRatingStats();
  const recs = recommend(
    day.items,
    {
      diets: list(p.diet).filter((d): d is DietaryTag => (DIETARY_TAGS as readonly string[]).includes(d)),
      excludeDiets: list(p.notdiet).filter((d): d is DietaryTag => (DIETARY_TAGS as readonly string[]).includes(d)),
      excludeAllergens: list(p.no).filter((a): a is Allergen => (ALLERGENS as readonly string[]).includes(a)),
      strict: p.strict === true,
      favouriteIds: list(p.fav, 200),
      favouriteLocations: list(p.favloc),
      proteinFocus: p.protein === true,
    },
    category,
    { ratings, budgetCents, triedIds: list(p.tried, 300), limit: 10, today: day.date },
  );
  return NextResponse.json(
    { date: day.date, recommendations: recs.map((r) => ({ item: r.item, reasons: r.reasons, warnings: r.warnings, stats: ratings.get(r.item.id) ?? null })) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
