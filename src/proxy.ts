import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { TERMS_VERSION } from "@/lib/legal";
import { TERMS_COOKIE, TERMS_UPDATE_PATH, isTermsExempt, termsCookieValue } from "@/lib/terms-gate";
import { isGateOn, isInvited, isPublicPath, testerEmails } from "@/lib/tester-gate";

const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Content-Type": "text/plain" } });

/** Routes that read the session even when the tester gate is off. Everything else stays cacheable. */
const SESSION_ROUTES = /^\/(community|review|profile|admin|auth|u|terms\/updated)(\/|$)/;

/**
 * Keeps the Supabase auth session fresh, hides /admin from everyone who isn't a
 * moderator or admin (they get a plain 404) and, while TESTER_EMAILS is set,
 * lets only invited testers past the sign-in page. Signed-in people who haven't accepted
 * the current terms version are sent to the "We've updated our terms" page first.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const invited = testerEmails();
  const gated = isGateOn(invited) && !isPublicPath(path);
  if (!gated && !SESSION_ROUTES.test(path)) return NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  let response = NextResponse.next({ request });
  if (!url || !key) {
    // A gated site with no sign-in configured stays closed.
    if (gated) return new NextResponse("Not available", { status: 503, headers: { "Content-Type": "text/plain" } });
    return isAdmin ? notFound() : response;
  }

  const supabase = createServerClient(url, key, {
    cookieOptions: { secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (gated && !isInvited(typeof claims?.email === "string" ? claims.email : null, invited)) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Invited testers only." }, { status: 401 });
    const to = request.nextUrl.clone();
    to.pathname = "/auth";
    to.search = "";
    to.searchParams.set("gate", claims?.sub ? "denied" : "invite");
    if (!claims?.sub) to.searchParams.set("next", `${path}${request.nextUrl.search}`);
    const redirect = NextResponse.redirect(to);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    redirect.headers.set("Cache-Control", "no-store");
    return redirect;
  }

  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  if (userId && !isTermsExempt(path) && request.cookies.get(TERMS_COOKIE)?.value !== termsCookieValue(userId)) {
    const { data: accepted, error } = await supabase.from("terms_acceptances").select("version").eq("user_id", userId).eq("version", TERMS_VERSION).maybeSingle();
    if (!error && !accepted) {
      if (path.startsWith("/api/")) return NextResponse.json({ error: "Please accept the updated terms first.", code: "terms" }, { status: 403 });
      const to = request.nextUrl.clone();
      to.pathname = TERMS_UPDATE_PATH;
      to.search = "";
      to.searchParams.set("next", `${path}${request.nextUrl.search}`);
      const redirect = NextResponse.redirect(to);
      response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
      redirect.headers.set("Cache-Control", "no-store");
      return redirect;
    }
    // A lookup error lets the request through without caching, so the check runs again next time.
    if (accepted) {
      response.cookies.set(TERMS_COOKIE, termsCookieValue(userId), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
    }
  }

  if (isAdmin) {
    if (!userId) return notFound();
    const { data: profile } = await supabase.from("profiles").select("role, status").eq("id", userId).maybeSingle();
    if (!profile || profile.status === "banned" || (profile.role !== "moderator" && profile.role !== "admin")) return notFound();
  }
  return response;
}

export const config = {
  // Everything but build assets, so the tester gate covers every page and API route.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
