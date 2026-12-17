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
 * Session cookie hardening. Supabase's SSR helpers need JavaScript access to
 * the session cookie (httpOnly stays false by design), so we make sure it is
 * HTTPS-only in production and never sent on cross-site subresource requests.
 */
export const AUTH_COOKIE_OPTIONS = {
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
