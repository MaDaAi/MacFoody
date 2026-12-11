import "server-only";

import { getServerSupabase } from "./server";

/** The signed-in user's role, checked on the server (RLS lets users read their own profile). */
export async function getCurrentRole(): Promise<"user" | "moderator" | "admin" | null> {
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data } = await sb.from("profiles").select("role, status").eq("id", auth.user.id).maybeSingle();
  if (!data || data.status === "banned") return null;
  return data.role as "user" | "moderator" | "admin";
}

export async function isStaff(): Promise<boolean> {
  const role = await getCurrentRole();
  return role === "moderator" || role === "admin";
}
