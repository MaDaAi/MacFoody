import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { movePhoto, removePhotoFiles, thumbPath } from "@/lib/photo-storage";
import { isSameOrigin } from "@/lib/security";
import { requireMember } from "@/lib/supabase/admin";
import { PENDING_PHOTO_BUCKET } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/** Photos waiting for approval, with short-lived links (moderators only). */
export async function GET() {
  const member = await requireMember({ staff: true });
  if (member instanceof NextResponse) return member;
  const { admin } = member;
  const { data: rows } = await admin
    .from("review_photos")
    .select("id, storage_path, width, height, created_at, user_id, reviews(food_id, food_name, body)")
    .eq("status", "pending")
    .order("created_at")
    .limit(50);
  const list = rows ?? [];
  const paths = list.flatMap((r) => [r.storage_path as string, thumbPath(r.storage_path as string)]);
  const { data: signed } = paths.length ? await admin.storage.from(PENDING_PHOTO_BUCKET).createSignedUrls(paths, 600) : { data: [] };
  const url = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return NextResponse.json(
    {
      photos: list.map((r) => {
        const review = (Array.isArray(r.reviews) ? r.reviews[0] : r.reviews) as { food_id: string; food_name: string; body: string | null } | null;
        return {
          id: r.id,
          createdAt: r.created_at,
          userId: r.user_id,
          width: r.width,
          height: r.height,
          url: url.get(r.storage_path as string) ?? null,
          thumbUrl: url.get(thumbPath(r.storage_path as string)) ?? null,
          foodId: review?.food_id ?? null,
          foodName: review?.food_name ?? null,
          reviewText: review?.body ?? null,
        };
      }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const Action = z.object({
  id: z.string().regex(/^[0-9a-f-]{36}$/),
  action: z.enum(["approve", "reject", "hide", "remove"]),
  reason: z.string().trim().min(3).max(500).optional(),
  reportId: z.string().regex(/^[0-9a-f-]{36}$/).optional(),
});

/**
 * approve: pending → public. reject / remove: delete the files.
 * hide: public → private bucket (still kept, no longer reachable by URL).
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const member = await requireMember({ staff: true });
  if (member instanceof NextResponse) return member;
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const { id, action, reason, reportId } = parsed.data;
  const { admin, userId } = member;

  const { data: photo } = await admin.from("review_photos").select("id, storage_path, status").eq("id", id).maybeSingle();
  if (!photo) return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  const path = photo.storage_path as string;

  let status: "published" | "hidden" | "removed";
  if (action === "approve") {
    if (photo.status !== "pending" && photo.status !== "hidden") return NextResponse.json({ error: "This photo isn't waiting for approval." }, { status: 409 });
    if (!(await movePhoto(admin, path, "public"))) return NextResponse.json({ error: "Couldn't publish the photo files." }, { status: 500 });
    status = "published";
  } else if (action === "hide") {
    if (photo.status === "published" && !(await movePhoto(admin, path, "pending"))) return NextResponse.json({ error: "Couldn't hide the photo files." }, { status: 500 });
    status = "hidden";
  } else {
    await removePhotoFiles(admin, [path]);
    status = "removed";
  }

  const { error } = await admin.from("review_photos").update({ status }).eq("id", id);
  if (error) return NextResponse.json({ error: "The files moved but the photo record didn't update." }, { status: 500 });
  await admin.from("moderation_actions").insert({
    moderator_id: userId,
    target_type: "photo",
    target_id: id,
    action: action === "approve" ? "approve_photo" : action === "reject" ? "reject_photo" : action,
    reason: reason ?? (action === "approve" ? "Approved in photo review" : "Rejected in photo review"),
    report_id: reportId ?? null,
  });
  return NextResponse.json({ ok: true, status });
}
