/**
 * Invite-only testing. When the server-only TESTER_EMAILS variable lists one or more
 * emails, every page needs a Google sign-in with one of those emails. Without it the
 * site is open as usual. The list lives in the hosting environment, never in the repo.
 */

/** Pages anyone can open while the gate is on: sign-in, the legal pages and static files. */
const PUBLIC_PREFIXES = ["/auth", "/privacy", "/terms", "/guidelines", "/about", "/api/health", "/pwa-icon/", "/.well-known/"];
const PUBLIC_FILES = new Set(["/manifest.webmanifest", "/icon.svg", "/sw.js", "/robots.txt", "/favicon.ico", "/third-party-notices.txt"]);

export function parseTesterEmails(raw: string | undefined | null): Set<string> {
  return new Set(
    (raw ?? "")
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

export function testerEmails(): Set<string> {
  return parseTesterEmails(process.env.TESTER_EMAILS);
}

export function isGateOn(list: Set<string> = testerEmails()): boolean {
  return list.size > 0;
}

export function isInvited(email: string | null | undefined, list: Set<string> = testerEmails()): boolean {
  return Boolean(email) && list.has(email!.trim().toLowerCase());
}

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_FILES.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((p) => (p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`)));
}
