import { NextResponse, type NextRequest } from "next/server";

import { cleanPhoto, MAX_UPLOAD_BYTES, PhotoRejected } from "@/lib/photo-server";
import { removePhotoFiles, thumbPath } from "@/lib/photo-storage";
import { isSameOrigin, rateLimit } from "@/lib/security";
import { requireMember } from "@/lib/supabase/admin";
import { MAX_PHOTOS_PER_REVIEW, PENDING_PHOTO_BUCKET } from "@/lib/supabase/config";

export const runtime = "nodejs";

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Add one photo to the member's review. The upload is checked and re-encoded
 * on the server (see photo-server.ts), stored in a private bucket and kept out
 * of public view until a moderator approves it.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/reviews/[id]/photos">) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const { id: reviewId } = await ctx.params;
  if (!UUID.test(reviewId)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) return NextResponse.json({ error: "That photo is too large." }, { status: 413 });

  const member = await requireMember({ post: true });
  if (member instanceof NextResponse) return member;
  const { admin, userId } = member;
  if (!rateLimit(`photo:${userId}`, 30, 60 * 60 * 1000)) return NextResponse.json({ error: "You've uploaded a lot recently. Please try again later." }, { status: 429 });

  const { data: review } = await admin.from("reviews").select("id, user_id").eq("id", reviewId).maybeSingle();
  if (!review || review.user_id !== userId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { count } = await admin.from("review_photos").select("id", { count: "exact", head: true }).eq("review_id", reviewId).in("status", ["pending", "published"]);
  if ((count ?? 0) >= MAX_PHOTOS_PER_REVIEW) return NextResponse.json({ error: `A review can have up to ${MAX_PHOTOS_PER_REVIEW} photos.` }, { status: 409 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "No photo received." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "That photo is too large." }, { status: 413 });

  let photo;
  try {
    photo = await cleanPhoto(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof PhotoRejected) return NextResponse.json({ error: e.message }, { status: 415 });
    throw e;
  }

  const path = `${userId}/${reviewId}/${crypto.randomUUID().replace(/-/g, "")}.webp`;
  const bucket = admin.storage.from(PENDING_PHOTO_BUCKET);
  const opts = { contentType: "image/webp", upsert: false, cacheControl: "31536000" };
  const up = await bucket.upload(path, photo.full, opts);
  const upThumb = up.error ? up : await bucket.upload(thumbPath(path), photo.thumb, opts);
  if (up.error || upThumb.error) {
    await removePhotoFiles(admin, [path]);
    return NextResponse.json({ error: "The photo couldn't be uploaded. Please try again." }, { status: 500 });
  }
  const row = await admin.from("review_photos").insert({ review_id: reviewId, user_id: userId, storage_path: path, width: photo.width, height: photo.height, status: "pending" }).select("id").single();
  if (row.error) {
    await removePhotoFiles(admin, [path]);
    const limited = row.error.message.includes("rate limit");
    return NextResponse.json({ error: limited ? "You've uploaded a lot recently. Please try again later." : "The photo couldn't be saved." }, { status: limited ? 429 : 500 });
  }
  return NextResponse.json({ id: row.data.id, status: "pending" });
}
