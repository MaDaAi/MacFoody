export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Community features (accounts, reviews, photos) need a Supabase project. */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export const PHOTO_BUCKET = "review-photos";
/** Private bucket where new photos wait for a moderator. */
export const PENDING_PHOTO_BUCKET = "review-photos-pending";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS_PER_REVIEW = 4;
/**
 * Stored photo sizes. The full photo opens when someone taps a thumbnail;
 * lists only load the thumbnail. Keeping both small stretches the storage and
 * download (egress) allowances of the hosting plan.
 */
export const PHOTO_MAX_SIDE = 1280;
export const PHOTO_QUALITY = 78;
export const THUMB_MAX_SIDE = 480;
export const THUMB_QUALITY = 70;

/** "<uid>/<review>/<name>.webp" → its thumbnail path. */
export function thumbPath(path: string): string {
  return path.replace(/\.(webp|jpe?g)$/, "_thumb.$1");
}

/**
 * Session cookie hardening. Supabase's SSR helpers need JavaScript access to
 * the session cookie (httpOnly stays false by design), so we make sure it is
 * HTTPS-only in production and never sent on cross-site subresource requests.
 */
export const AUTH_COOKIE_OPTIONS = {
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
