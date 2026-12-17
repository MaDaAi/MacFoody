import { NextResponse, type NextRequest } from "next/server";

import { removePhotoFiles } from "@/lib/photo-storage";
import { isSameOrigin } from "@/lib/security";
import { requireMember } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f-]{36}$/;

/** Delete the member's own review (admins: any review) with its photos in both buckets. */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/reviews/[id]">) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const member = await requireMember();
  if (member instanceof NextResponse) return member;
  const { admin, userId, role } = member;

  const { data: review } = await admin.from("reviews").select("id, user_id").eq("id", id).maybeSingle();
  if (!review || (review.user_id !== userId && role !== "admin")) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const { data: photos } = await admin.from("review_photos").select("storage_path").eq("review_id", id);
  await removePhotoFiles(admin, (photos ?? []).map((p) => p.storage_path as string));
  const { error } = await admin.from("reviews").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Couldn't delete the review." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
