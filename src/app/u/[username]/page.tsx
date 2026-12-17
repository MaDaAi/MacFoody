import { BadgeCheck, Camera, MessageSquare, ThumbsUp } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FollowButton } from "@/components/follow-button";
import { ReportButton } from "@/components/report-button";
import { ReviewList } from "@/components/review-list";
import { Badge, PageHeader, Stat } from "@/components/ui";
import { getPublicSupabase } from "@/lib/supabase/public";

export const revalidate = 300;

interface PublicProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  verified_student: boolean;
  show_badges: boolean;
  created_at: string;
  review_count: number;
  photo_count: number;
  helpful_received: number;
}

async function load(username: string): Promise<PublicProfile | null> {
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return null;
  const sb = getPublicSupabase();
  if (!sb) return null;
  const { data } = await sb.from("public_profiles").select("*").eq("username", username).maybeSingle();
  return (data as PublicProfile) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const p = await load((await params).username);
  return p ? { title: `${p.display_name ?? p.username} on MacFoody` } : {};
}

function badges(p: PublicProfile): string[] {
  const out: string[] = [];
  if (p.review_count >= 1) out.push("First review");
  if (p.review_count >= 10) out.push("Regular reviewer");
  if (p.review_count >= 50) out.push("Campus critic");
  if (p.photo_count >= 5) out.push("Food photographer");
  if (p.helpful_received >= 25) out.push("Helpful voice");
  return out;
}

export default async function PublicProfilePage({ params }: PageProps<"/u/[username]">) {
  const p = await load((await params).username);
  if (!p) notFound();
  return (
    <div className="space-y-6">
      <PageHeader
        title={p.display_name ?? p.username}
        subtitle={
          <span className="inline-flex items-center gap-2">
            @{p.username}
            {p.verified_student && (
              <span className="inline-flex items-center gap-0.5 text-success">
                <BadgeCheck className="h-4 w-4" aria-hidden /> Student (@mcmaster.ca email)
              </span>
            )}
          </span>
        }
      >
        <div className="flex gap-2">
          <FollowButton userId={p.id} />
          <ReportButton targetType="profile" targetId={p.id} label="Report" kinds={["abuse", "spam", "other"]} />
        </div>
      </PageHeader>
      {p.bio && <p className="max-w-2xl text-muted">{p.bio}</p>}
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Reviews" value={<span className="inline-flex items-center gap-2"><MessageSquare className="h-5 w-5 text-primary" />{p.review_count}</span>} />
        <Stat label="Photos" value={<span className="inline-flex items-center gap-2"><Camera className="h-5 w-5 text-primary" />{p.photo_count}</span>} />
        <Stat label="Helpful votes" value={<span className="inline-flex items-center gap-2"><ThumbsUp className="h-5 w-5 text-primary" />{p.helpful_received}</span>} />
      </div>
      {p.show_badges && badges(p).length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Badges">
          {badges(p).map((b) => (
            <li key={b}>
              <Badge tone="accent">{b}</Badge>
            </li>
          ))}
        </ul>
      )}
      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Reviews</h2>
        <ReviewList userId={p.id} showFood />
      </section>
    </div>
  );
}
