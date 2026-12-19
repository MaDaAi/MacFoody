-- Close the last direct paths around the photo pipeline (2026-12-19)
--
-- 1. Nobody can list the public photo bucket any more. Approved photos are
--    still served by their public URL (public buckets don't need a select
--    policy for that), but the storage API no longer hands out the folder
--    names, which are user ids.
-- 2. Reviews and photo rows are deleted only by the app's server
--    (DELETE /api/reviews/[id], moderation and account deletion), which removes
--    the files in both buckets too. Deleting the rows straight from the
--    browser used to leave approved files reachable by URL.

drop policy if exists "review photos read" on storage.objects;
drop policy if exists "review photos delete own" on storage.objects;

drop policy if exists "reviews delete own" on public.reviews;
drop policy if exists "photos delete own" on public.review_photos;

-- 3. A photo row that doesn't say otherwise waits for a moderator. The server
--    already inserts 'pending' explicitly; this makes the safe value the default.
alter table public.review_photos alter column status set default 'pending';
