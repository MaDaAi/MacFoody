"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { AUTH_COOKIE_OPTIONS, SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./config";

let client: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions: { ...AUTH_COOKIE_OPTIONS, secure: AUTH_COOKIE_OPTIONS.secure && typeof location !== "undefined" && location.protocol === "https:" },
  });
  return client;
}
