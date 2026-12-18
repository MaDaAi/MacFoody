import { TERMS_VERSION } from "./legal";
import { isPublicPath } from "./tester-gate";

/**
 * Signed-in people must have accepted the current TERMS_VERSION before they can use their account.
 * The database (`terms_acceptances`) is the record; this cookie only saves a lookup on every request
 * and is tied to the user id, so it stops matching after a version bump or a different sign-in.
 */
export const TERMS_COOKIE = "macfoody-terms";
export const TERMS_UPDATE_PATH = "/terms/updated";

export function termsCookieValue(userId: string, version: string = TERMS_VERSION): string {
  return `${userId}:${version}`;
}

/** Pages and routes someone who hasn't accepted yet can still use: the legal pages, sign-in, the accept route, and data export/deletion. */
export function isTermsExempt(pathname: string): boolean {
  if (isPublicPath(pathname)) return true;
  return pathname === "/api/terms" || pathname.startsWith("/api/account/");
}
