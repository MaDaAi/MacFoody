-- Content screening (2026-12-16)
--
-- Public text and photos now go through the app's server, which checks them
-- before anything is stored:
--   * reviews, usernames, display names and bios are run through a language
--     filter (no swearing, slurs or sexual language);
--   * photos are decoded and re-encoded on the server, so only real images are
--     kept, and they wait in a private bucket until a moderator approves them.
-- Clients can no longer write these directly, so the checks can't be skipped.

-- 1. Photos waiting for a moderator. --------------------------------------
alter type public.content_status add value if not exists 'pending';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos-pending', 'review-photos-pending', false, 5242880, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Approved photos are re-encoded WebP written by the server only.
update storage.buckets set allowed_mime_types = array['image/webp'] where id = 'review-photos';

-- Only the server (service role) uploads, to either bucket.
drop policy if exists "review photos upload own" on storage.objects;

-- The private bucket has no client policies at all: the server lists waiting
-- photos for moderators with short-lived signed links.

-- 2. Reviews and photo rows are written by the server only. ------------------
drop policy if exists "reviews insert own" on public.reviews;
drop policy if exists "reviews update own" on public.reviews;
create policy "reviews moderate" on public.reviews for update
  using (private.is_moderator()) with check (private.is_moderator());

drop policy if exists "photos insert own" on public.review_photos;

-- 3. Public profile text is changed by the server only. ---------------------
-- Signed-in clients can still change their own settings (show_badges), but
-- username, display name and bio go through the filtered API route.
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  new.created_at := old.created_at;
  if not private.is_admin() then
    new.role := old.role;
    new.verified_student := old.verified_student;
    new.university_id := old.university_id;
    if not private.is_moderator() then new.status := old.status; end if;
  end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('anon', 'authenticated') then
    new.username := old.username;
    new.display_name := old.display_name;
    new.bio := old.bio;
  end if;
  return new;
end;
$$;
revoke execute on function public.protect_profile_fields() from public, anon, authenticated;

-- 4. Photo approvals are logged like other moderation actions. --------------
alter table public.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check check (action in (
  'hide', 'remove', 'restore', 'warn', 'restrict', 'ban', 'unban', 'resolve_report', 'dismiss_report', 'verify_correction',
  'approve_photo', 'reject_photo'
));
