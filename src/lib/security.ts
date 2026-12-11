import "server-only";

import type { NextRequest } from "next/server";

/** Reject cross-site state-changing requests (CSRF defence for cookie-authenticated routes). */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const buckets = new Map<string, { count: number; reset: number }>();

/** Best-effort in-memory rate limit per key (per server instance). */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 10_000) {
    // Bound memory: drop expired windows, and if still huge, start fresh.
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    if (buckets.size > 10_000) buckets.clear();
  }
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= limit;
}

/** Best-effort client key for rate limiting (Vercel sets x-forwarded-for). */
export function clientKey(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "unknown";
}

export function tooManyRequests(): Response {
  return new Response(JSON.stringify({ error: "Too many requests. Please slow down." }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": "60", "Cache-Control": "no-store" },
  });
}
