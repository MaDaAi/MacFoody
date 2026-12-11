-- Security hardening (from the Supabase security advisor).
--
-- 1. Public views now run with the caller's permissions (security_invoker),
--    so Row Level Security always applies. Profiles hold no private data
--    (email lives in auth.users), so non-banned profiles become readable.
-- 2. Helper functions used by RLS policies move to a non-exposed `private`
--    schema so they can't be called through /rest/v1/rpc. Policies reference
--    functions by OID, so they keep working after the move.
-- 3. Trigger functions can no longer be executed directly by API roles.

-- 1. Views ------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to anon, authenticated;

alter function public.is_moderator() set schema private;
alter function public.is_admin() set schema private;
alter function public.can_post() set schema private;

-- Functions that call the helpers by unqualified name need the new schema on their path.
alter function public.protect_profile_fields() set search_path = public, private;
alter function public.touch_updated_at() set search_path = public;

create policy "profiles readable" on public.profiles
  for select using (status <> 'banned' or id = auth.uid() or private.is_moderator());

alter view public.food_rating_stats set (security_invoker = true);
alter view public.review_feed set (security_invoker = true);
alter view public.public_profiles set (security_invoker = true);

-- 2./3. Function execution ---------------------------------------------------
revoke execute on function public.audit_moderation() from public, anon, authenticated;
revoke execute on function public.enforce_rate_limit() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_confirmed() from public, anon, authenticated;
revoke execute on function public.protect_profile_fields() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
