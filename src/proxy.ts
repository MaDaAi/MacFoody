import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Content-Type": "text/plain" } });

/**
 * Keeps the Supabase auth session fresh, and hides /admin from everyone who
 * isn't a moderator or admin (they get a plain 404).
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isAdmin = request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/");
  let response = NextResponse.next({ request });
  if (!url || !key) return isAdmin ? notFound() : response;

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
  if (isAdmin) {
    const userId = data?.claims?.sub;
    if (!userId) return notFound();
    const { data: profile } = await supabase.from("profiles").select("role, status").eq("id", userId).maybeSingle();
    if (!profile || profile.status === "banned" || (profile.role !== "moderator" && profile.role !== "admin")) return notFound();
  }
  return response;
}

export const config = {
  // Only routes that read the session; menus stay cacheable.
  matcher: ["/community/:path*", "/review/:path*", "/profile/:path*", "/admin/:path*", "/auth/:path*", "/u/:path*"],
};
