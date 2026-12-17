import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getFoods } from "@/lib/data";
import { BLOCKED_LANGUAGE_MESSAGE, hasBlockedLanguage } from "@/lib/moderation";
import { isSameOrigin, rateLimit } from "@/lib/security";
import { requireMember } from "@/lib/supabase/admin";

const stars = z.number().int().min(1).max(5);
const Body = z.object({
  foodId: z.string().regex(/^[a-z0-9-]{3,120}$/),
  overall: stars,
  taste: stars.nullable(),
  portion: stars.nullable(),
  value: stars.nullable(),
  body: z.string().max(2000).nullable(),
  visitedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/**
 * Create or update the signed-in member's review of a dish.
 * Reviews are only written here (the database refuses direct client writes),
 * so the language filter can't be skipped.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const member = await requireMember({ post: true });
  if (member instanceof NextResponse) return member;
  if (!rateLimit(`review:${member.userId}`, 20, 60 * 60 * 1000)) return NextResponse.json({ error: "You've posted a lot recently. Please try again later." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the review and try again." }, { status: 400 });
  const r = parsed.data;
  const text = r.body?.trim() || null;
  if (hasBlockedLanguage(text)) return NextResponse.json({ error: BLOCKED_LANGUAGE_MESSAGE, field: "body" }, { status: 422 });

  // Dish name and location come from our own catalogue, never from the request.
  const food = (await getFoods()).foods[r.foodId];
  if (!food) return NextResponse.json({ error: "We couldn't find that dish." }, { status: 404 });

  const content = { overall: r.overall, taste: r.taste, portion: r.portion, value: r.value, body: text, visited_on: r.visitedOn };
  const { admin, userId } = member;
  const { data: existing } = await admin.from("reviews").select("id").eq("user_id", userId).eq("food_id", r.foodId).maybeSingle();
  const res = existing
    ? await admin.from("reviews").update(content).eq("id", existing.id).select("id").single()
    : await admin.from("reviews").insert({ ...content, user_id: userId, food_id: r.foodId, food_name: food.name.slice(0, 160), location_slug: food.locationSlug }).select("id").single();
  if (res.error || !res.data) {
    const limited = res.error?.message.includes("rate limit");
    return NextResponse.json({ error: limited ? "You've posted a lot recently. Please try again later." : "Couldn't save your review. Please try again." }, { status: limited ? 429 : 500 });
  }
  return NextResponse.json({ id: res.data.id, updated: Boolean(existing) });
}
