import { NextResponse, type NextRequest } from "next/server";

import { clientKey, rateLimit, tooManyRequests } from "@/lib/security";
import { getFoodItem } from "@/lib/data";
import { getRatingStats } from "@/lib/supabase/public";

/** Fetch up to 20 items by id (used by favourites and comparisons). */
export async function GET(req: NextRequest) {
  if (!rateLimit(`items:${clientKey(req)}`, 60, 60_000)) return tooManyRequests();
  const ids = (req.nextUrl.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9-]{3,120}$/.test(s))
    .slice(0, 20);
  const [results, stats] = await Promise.all([Promise.all(ids.map(async (id) => ({ id, ...(await getFoodItem(id)) }))), getRatingStats(ids)]);
  return NextResponse.json(
    { items: results.map((r) => ({ id: r.id, item: r.item, scheduled: r.scheduled, stats: stats.get(r.id) ?? null, food: r.food ? { name: r.food.name, lastSeen: r.food.lastSeen } : null })) },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
