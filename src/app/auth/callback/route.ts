import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/safe-redirect";
import { TERMS_VERSION } from "@/lib/legal";
import { getServerSupabase } from "@/lib/supabase/server";

/** Completes email and Google sign-in, recording which terms version was accepted. Only same-site relative redirects are allowed. */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"), url.origin, "/community");
  const sb = await getServerSupabase();
  if (sb && code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) {
      // The sign-in form only builds this link after the person ticks / accepts the current terms.
      if (url.searchParams.get("terms") === TERMS_VERSION) {
        const { data } = await sb.auth.getUser();
        if (data.user) {
          await sb.from("terms_acceptances").upsert({ user_id: data.user.id, version: TERMS_VERSION }, { onConflict: "user_id,version", ignoreDuplicates: true });
        }
      }
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/auth?error=link", url.origin));
}
