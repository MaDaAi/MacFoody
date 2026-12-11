import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { isSameOrigin, rateLimit } from "@/lib/security";
import { PHOTO_BUCKET, SUPABASE_URL } from "@/lib/supabase/config";
import { getServerSupabase } from "@/lib/supabase/server";

/**
 * Permanently delete the signed-in user's account and community content.
 * Requires SUPABASE_SERVICE_ROLE_KEY (server-only). Database rows cascade from auth.users.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const sb = await getServerSupabase();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sb || !serviceKey) return NextResponse.json({ error: "Account deletion isn't available on this deployment." }, { status: 503 });
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!rateLimit(`delete:${auth.user.id}`, 3, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { confirm?: string };
  if (body.confirm !== "DELETE") return NextResponse.json({ error: "Confirmation missing." }, { status: 400 });

  const admin = createClient(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
  const uid = auth.user.id;
  // Remove uploaded photos (stored under <uid>/...).
  const { data: folders } = await admin.storage.from(PHOTO_BUCKET).list(uid, { limit: 1000 });
  for (const f of folders ?? []) {
    const { data: files } = await admin.storage.from(PHOTO_BUCKET).list(`${uid}/${f.name}`, { limit: 1000 });
    const paths = (files ?? []).map((x) => `${uid}/${f.name}/${x.name}`);
    if (paths.length) await admin.storage.from(PHOTO_BUCKET).remove(paths);
  }
  await admin.from("audit_log").insert({ actor_id: uid, action: "account_deleted", target: `user:${uid}` });
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return NextResponse.json({ error: "Deletion failed. Please try again." }, { status: 500 });
  await sb.auth.signOut();
  return NextResponse.json({ ok: true });
}
