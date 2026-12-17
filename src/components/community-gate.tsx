"use client";

import { Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { useAuth } from "@/lib/supabase/use-auth";
import { EmptyState, Skeleton, buttonClass } from "./ui";

/** Renders children only for signed-in users; explains why otherwise. */
export function CommunityGate({ children, action = "do this" }: { children: (auth: ReturnType<typeof useAuth>) => ReactNode; action?: string }) {
  const auth = useAuth();
  if (!auth.configured) {
    return (
      <EmptyState icon={<Users className="h-8 w-8" />} title="Community features aren't connected">
        This copy of MacFoody hasn&apos;t been connected to a community database yet, so accounts, reviews and photos are off. Menus, filters and your private tracker still work.
      </EmptyState>
    );
  }
  if (auth.loading) return <Skeleton className="h-40 w-full" />;
  if (!auth.user) {
    return (
      <EmptyState icon={<Users className="h-8 w-8" />} title={`Sign in to ${action}`} action={<Link href="/auth" className={buttonClass()}>Sign in</Link>}>
        Browsing is open to everyone. Posting, voting and uploading need a free account. Sign in with your @mcmaster.ca email to get a student badge; we never ask for your MacID password.
      </EmptyState>
    );
  }
  if (auth.profile && (auth.profile.status === "restricted" || auth.profile.status === "banned")) {
    return (
      <EmptyState title="Your account is restricted">
        You can&apos;t post right now because of a moderation action. You can <Link href="/profile" className="text-primary underline">appeal from your profile</Link>.
      </EmptyState>
    );
  }
  return <>{children(auth)}</>;
}
