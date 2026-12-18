import { NextResponse, type NextRequest } from "next/server";

import { TERMS_VERSION } from "@/lib/legal";
import { isSameOrigin, rateLimit } from "@/lib/security";
import { getServerSupabase } from "@/lib/supabase/server";
import { TERMS_COOKIE, termsCookieValue } from "@/lib/terms-gate";

/** Records that the signed-in person accepted the current terms, privacy policy and guidelines. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const sb = await getServerSupabase();
  if (!sb) return NextResponse.json({ error: "Accounts aren't available on this deployment." }, { status: 503 });
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!rateLimit(`terms:${auth.user.id}`, 10, 60 * 1000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { version?: string; agreed?: boolean; age13?: boolean };
  // The person must have seen the version they're accepting; a stale page gets reloaded instead.
  if (body.version !== TERMS_VERSION) return NextResponse.json({ error: "The terms changed again. Reload the page to see the latest version." }, { status: 409 });

  if (body.agreed !== true || body.age13 !== true) return NextResponse.json({ error: "Tick both boxes to agree." }, { status: 400 });

  const { error } = await sb.from("terms_acceptances").upsert({ user_id: auth.user.id, version: TERMS_VERSION }, { onConflict: "user_id,version", ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: "Couldn't save that. Please try again." }, { status: 500 });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(TERMS_COOKIE, termsCookieValue(auth.user.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}
