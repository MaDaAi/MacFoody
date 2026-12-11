"use client";

import { UserPlus, UserCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/lib/supabase/use-auth";
import { buttonClass } from "./ui";

export function FollowButton({ userId }: { userId: string }) {
  const { sb, user } = useAuth();
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    if (!sb || !user) return;
    sb.from("user_follows").select("followee_id").eq("follower_id", user.id).eq("followee_id", userId).maybeSingle().then(({ data }) => setFollowing(Boolean(data)));
  }, [sb, user, userId]);

  if (!sb || !user || user.id === userId) return null;
  return (
    <button
      type="button"
      aria-pressed={following}
      className={buttonClass(following ? "secondary" : "primary", "sm")}
      onClick={async () => {
        const { error } = following
          ? await sb.from("user_follows").delete().eq("follower_id", user.id).eq("followee_id", userId)
          : await sb.from("user_follows").insert({ follower_id: user.id, followee_id: userId });
        if (!error) setFollowing(!following);
      }}
    >
      {following ? <UserCheck className="h-4 w-4" aria-hidden /> : <UserPlus className="h-4 w-4" aria-hidden />}
      {following ? "Following" : "Follow"}
    </button>
  );
}
