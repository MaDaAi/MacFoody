import { NextResponse, type NextRequest } from "next/server";

import { clientKey, rateLimit, tooManyRequests } from "@/lib/security";
import { getMenuDay } from "@/lib/data";
import { recommend, type RecCategory } from "@/lib/recommend";
import { getRatingStats } from "@/lib/supabase/public";
import { ALLERGENS, DIETARY_TAGS, type Allergen, type DietaryTag } from "@/lib/types";

const CATEGORIES: RecCategory[] = ["for_you", "best_value", "top_rated", "affordable", "high_protein", "new_to_try", "within_budget"];

function list(v: string | null, max = 50): string[] {
  return (v ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, max);
}

/** Personalised recommendations. Preferences are passed per request and never stored on the server. */
export async function GET(req: NextRequest) {
  if (!rateLimit(`recommend:${clientKey(req)}`, 60, 60_000)) return tooManyRequests();
  const p = req.nextUrl.searchParams;
  const category = (p.get("cat") as RecCategory) ?? "for_you";
  if (!CATEGORIES.includes(category)) return NextResponse.json({ error: "unknown category" }, { status: 400 });
  const budget = p.get("budget");
  const budgetCents = budget != null && /^\d{1,6}$/.test(budget) ? Number(budget) : null;

  const day = await getMenuDay();
  const ratings = await getRatingStats();
  const recs = recommend(
    day.items,
    {
      diets: list(p.get("diet")).filter((d): d is DietaryTag => (DIETARY_TAGS as readonly string[]).includes(d)),
      excludeAllergens: list(p.get("no")).filter((a): a is Allergen => (ALLERGENS as readonly string[]).includes(a)),
      strict: p.get("strict") === "1",
      favouriteIds: list(p.get("fav"), 200),
      favouriteLocations: list(p.get("favloc")),
      proteinFocus: p.get("protein") === "1",
    },
    category,
    { ratings, budgetCents, triedIds: list(p.get("tried"), 300), limit: 10, today: day.date },
  );
  return NextResponse.json(
    { date: day.date, recommendations: recs.map((r) => ({ item: r.item, reasons: r.reasons, warnings: r.warnings, stats: ratings.get(r.item.id) ?? null })) },
    { headers: { "Cache-Control": "private, max-age=120" } },
  );
}
