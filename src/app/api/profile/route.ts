import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { BLOCKED_LANGUAGE_MESSAGE, hasBlockedLanguage, publicTextProblem } from "@/lib/moderation";
import { isSameOrigin, rateLimit } from "@/lib/security";
import { requireMember } from "@/lib/supabase/admin";

const Body = z.object({
  username: z.string().regex(/^[a-z0-9_]{3,24}$/),
  displayName: z.string().trim().max(40).nullable(),
  bio: z.string().trim().max(280).nullable(),
  showBadges: z.boolean(),
});

/** Update the member's public profile. Username, display name and bio are filtered and only change here. */
export async function PATCH(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const member = await requireMember();
  if (member instanceof NextResponse) return member;
  if (!rateLimit(`profile:${member.userId}`, 20, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many changes. Please try again later." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Usernames are 3–24 characters: lowercase letters, numbers and underscores." }, { status: 400 });
  const { username, showBadges } = parsed.data;
  const displayName = parsed.data.displayName || null;
  const bio = parsed.data.bio || null;
  if (hasBlockedLanguage(username.replace(/_/g, " ")) || hasBlockedLanguage(username)) return NextResponse.json({ error: BLOCKED_LANGUAGE_MESSAGE }, { status: 422 });
  const problem = publicTextProblem(displayName) ?? publicTextProblem(bio);
  if (problem) return NextResponse.json({ error: problem }, { status: 422 });

  const { error } = await member.admin.from("profiles").update({ username, display_name: displayName, bio, show_badges: showBadges }).eq("id", member.userId);
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That username is taken." : "Couldn't save." }, { status: error.code === "23505" ? 409 : 500 });
  return NextResponse.json({ ok: true });
}
