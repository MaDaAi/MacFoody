import { NextResponse } from "next/server";

import { getMenuDay } from "@/lib/data";
import { campusToday, isOlderThan } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Public, non-sensitive freshness check used by the monitoring workflow. */
export async function GET() {
  const today = campusToday();
  const day = await getMenuDay(today);
  const stale = day.isFallback || isOlderThan(day.fetchedAt, 30);
  return NextResponse.json(
    { ok: !stale, menuDate: day.date, today, fetchedAt: day.fetchedAt, dishes: day.items.length },
    { status: stale ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
