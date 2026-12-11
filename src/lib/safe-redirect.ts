/**
 * Resolve a user-supplied "next" path to a same-origin relative path.
 * Rejects absolute URLs, protocol-relative ("//x") and backslash tricks
 * ("/\x"), which browsers treat as another host.
 */
export function safeNextPath(next: string | null | undefined, origin: string, fallback = "/"): string {
  if (!next || next.length > 512 || !next.startsWith("/") || /[\\\u0000-\u001f]/.test(next) || next.startsWith("//")) return fallback;
  try {
    const url = new URL(next, origin);
    if (url.origin !== new URL(origin).origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
