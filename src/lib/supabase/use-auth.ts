"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { getBrowserSupabase } from "./browser";
import { thumbPath } from "./config";

export interface MyProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_path: string | null;
  bio: string | null;
  verified_student: boolean;
  role: "user" | "moderator" | "admin";
  status: "active" | "warned" | "restricted" | "banned";
  show_badges: boolean;
}

export function useAuth() {
  const sb = getBrowserSupabase();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(sb));

  useEffect(() => {
    if (!sb) return;
    let active = true;
    const load = async (u: User | null) => {
      if (!active) return;
      setUser(u);
      if (u) {
        const { data } = await sb.from("profiles").select("*").eq("id", u.id).maybeSingle();
        if (active) setProfile((data as MyProfile) ?? null);
      } else setProfile(null);
      if (active) setLoading(false);
    };
    sb.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => load(session?.user ?? null));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [sb]);

  return { configured: Boolean(sb), sb, user, profile, loading };
}

export function photoUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/review-photos/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** The small version of an approved photo, for lists and previews. */
export function photoThumbUrl(path: string): string {
  return photoUrl(thumbPath(path));
}
