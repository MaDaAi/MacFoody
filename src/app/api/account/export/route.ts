import { NextResponse, type NextRequest } from "next/server";

import { rateLimit } from "@/lib/security";
import { getServerSupabase } from "@/lib/supabase/server";

/** Download everything the community database holds about the signed-in user. */
export async function GET(req: NextRequest) {
  const sb = await getServerSupabase();
  if (!sb) return NextResponse.json({ error: "Community features are not configured." }, { status: 404 });
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!rateLimit(`export:${auth.user.id}`, 5, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  void req;
  const uid = auth.user.id;
  const [profile, reviews, photos, votes, reports, follows, appeals, notifications, terms] = await Promise.all([
    sb.from("profiles").select("*").eq("id", uid).maybeSingle(),
    sb.from("reviews").select("*").eq("user_id", uid),
    sb.from("review_photos").select("*").eq("user_id", uid),
    sb.from("review_votes").select("*").eq("user_id", uid),
    sb.from("reports").select("*").eq("reporter_id", uid),
    sb.from("user_follows").select("*").eq("follower_id", uid),
    sb.from("appeals").select("*").eq("user_id", uid),
    sb.from("notifications").select("*").eq("user_id", uid),
    sb.from("terms_acceptances").select("version, accepted_at").eq("user_id", uid),
  ]);
  const body = {
    exportedAt: new Date().toISOString(),
    account: { id: uid, email: auth.user.email, createdAt: auth.user.created_at },
    profile: profile.data,
    reviews: reviews.data,
    photos: photos.data,
    helpfulVotes: votes.data,
    reports: reports.data,
    following: follows.data,
    appeals: appeals.data,
    notifications: notifications.data,
    termsAccepted: terms.data,
    note: "Tracker, diary and preferences are stored on your device; export them from Settings.",
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="macfoody-account-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
