import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { PENDING_PHOTO_BUCKET, PHOTO_BUCKET } from "./supabase/config";

/** "<uid>/<review>/<name>.webp" → its thumbnail path. */
export function thumbPath(path: string): string {
  return path.replace(/\.(webp|jpe?g)$/, "_thumb.$1");
}

/** Remove a photo and its thumbnail from both buckets (missing files are ignored). */
export async function removePhotoFiles(admin: SupabaseClient, paths: string[]): Promise<void> {
  if (!paths.length) return;
  const all = paths.flatMap((p) => [p, thumbPath(p)]);
  await Promise.all([admin.storage.from(PHOTO_BUCKET).remove(all), admin.storage.from(PENDING_PHOTO_BUCKET).remove(all)]);
}

/** Move a photo and its thumbnail between the private (pending) and public buckets. */
export async function movePhoto(admin: SupabaseClient, path: string, to: "public" | "pending"): Promise<boolean> {
  const [from, dest] = to === "public" ? [PENDING_PHOTO_BUCKET, PHOTO_BUCKET] : [PHOTO_BUCKET, PENDING_PHOTO_BUCKET];
  const main = await admin.storage.from(from).move(path, path, { destinationBucket: dest });
  if (main.error) return false;
  await admin.storage.from(from).move(thumbPath(path), thumbPath(path), { destinationBucket: dest });
  return true;
}

/** Delete every file under "<uid>/" in both photo buckets. */
export async function removeUserPhotoFolders(admin: SupabaseClient, uid: string): Promise<void> {
  for (const bucket of [PHOTO_BUCKET, PENDING_PHOTO_BUCKET]) {
    const { data: folders } = await admin.storage.from(bucket).list(uid, { limit: 1000 });
    for (const f of folders ?? []) {
      const { data: files } = await admin.storage.from(bucket).list(`${uid}/${f.name}`, { limit: 1000 });
      const paths = (files ?? []).map((x) => `${uid}/${f.name}/${x.name}`);
      if (paths.length) await admin.storage.from(bucket).remove(paths);
    }
  }
}
