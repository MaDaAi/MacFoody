import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/safe-redirect";
import { TERMS_VERSION } from "@/lib/legal";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { getServerSupabase } from "@/lib/supabase/server";
import { TERMS_UPDATE_PATH } from "@/lib/terms-gate";
import { isGateOn, isInvited } from "@/lib/tester-gate";

/** An account this new was made by this very sign-in. */
const JUST_CREATED_MS = 10 * 60 * 1000;

/**
 * Completes Google sign-in and sends anyone who hasn't agreed to the current terms to the agreement page. Only same-site relative redirects are allowed.
 * While the tester gate is on, someone who isn't invited is signed out and the account the sign-in just created is deleted,
 * so we keep nothing about them.
 */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"), url.origin, "/community");
  const sb = await getServerSupabase();
  if (sb && code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data } = await sb.auth.getUser();
      const user = data.user;
      if (user && isGateOn() && !isInvited(user.email)) {
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        await sb.auth.signOut();
        if (serviceKey && Date.now() - new Date(user.created_at).getTime() < JUST_CREATED_MS) {
          const admin = createClient(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
          await admin.auth.admin.deleteUser(user.id);
        }
        return NextResponse.redirect(new URL("/auth?gate=denied", url.origin));
      }
      // Agreeing happens on its own page (checkboxes, links to each document), never by signing in alone.
      if (user) {
        const { data: accepted } = await sb.from("terms_acceptances").select("version").eq("user_id", user.id).eq("version", TERMS_VERSION).maybeSingle();
        if (!accepted) {
          const to = new URL(TERMS_UPDATE_PATH, url.origin);
          to.searchParams.set("next", next);
          return NextResponse.redirect(to);
        }
      }
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/auth?error=link", url.origin));
}
