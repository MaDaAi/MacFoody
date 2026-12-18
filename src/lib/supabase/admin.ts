import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { TERMS_VERSION } from "@/lib/legal";
import { SUPABASE_URL, isSupabaseConfigured } from "./config";
import { getServerSupabase } from "./server";

/** Service-role client (bypasses RLS). Server code only; never pass it to the browser. */
export function getAdminSupabase(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!isSupabaseConfigured() || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface Member {
  userId: string;
  role: "user" | "moderator" | "admin";
  status: "active" | "warned" | "restricted" | "banned";
  admin: SupabaseClient;
}

/**
 * The signed-in member behind this request, checked on the server.
 * Returns an error response when there is no session, the account can't post,
 * the person hasn't accepted the current terms, or (with `staff`) the account isn't a moderator.
 */
export async function requireMember(opts: { post?: boolean; staff?: boolean } = {}): Promise<Member | NextResponse> {
  const sb = await getServerSupabase();
  const admin = getAdminSupabase();
  if (!sb || !admin) return NextResponse.json({ error: "Community features aren't available on this deployment." }, { status: 503 });
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { data: profile } = await admin.from("profiles").select("role, status").eq("id", auth.user.id).maybeSingle();
  if (!profile) return NextResponse.json({ error: "Account not found." }, { status: 401 });
  const member: Member = { userId: auth.user.id, role: profile.role, status: profile.status, admin };
  const { data: accepted } = await admin.from("terms_acceptances").select("version").eq("user_id", auth.user.id).eq("version", TERMS_VERSION).maybeSingle();
  if (!accepted) return NextResponse.json({ error: "Please accept the updated terms first.", code: "terms" }, { status: 403 });
  if (member.status === "banned") return NextResponse.json({ error: "This account is banned." }, { status: 403 });
  if (opts.post && member.status === "restricted") return NextResponse.json({ error: "Your account can't post right now. You can appeal from your profile." }, { status: 403 });
  if (opts.staff && member.role !== "moderator" && member.role !== "admin") return NextResponse.json({ error: "Not found." }, { status: 404 });
  return member;
}
