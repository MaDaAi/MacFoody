-- Security audit fixes (2026-12-11)
--
-- 1. Votes: the "update own vote" policy let a user move their vote onto their
--    own review, bypassing the no-self-votes rule. The app never updates votes
--    (it deletes and re-inserts), so the policy is removed.
-- 2. Server-controlled timestamps and immutable fields: clients could set
--    created_at (e.g. to pin a review as "newest") or move a review to another
--    dish. A trigger now owns these columns.
-- 3. Reports can't be created pre-resolved; photos are always inserted as
--    published with a well-formed storage path; review ids/slugs must match
--    the app's formats.
-- 4. Users can't change their own university link, and every role/status
--    change is written to the audit log.

-- 1 -------------------------------------------------------------------------
drop policy if exists "votes update own" on public.review_votes;

-- 2 -------------------------------------------------------------------------
create or replace function private.enforce_server_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    if tg_table_name = 'reviews' then new.updated_at := now(); end if;
    return new;
  end if;
  -- UPDATE: creation time is fixed; a review stays on the dish and author it was written for.
  new.created_at := old.created_at;
  if tg_table_name = 'reviews' then
    new.food_id := old.food_id;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;
revoke execute on function private.enforce_server_fields() from public, anon, authenticated;

create trigger reviews_server_fields before insert or update on public.reviews
  for each row execute function private.enforce_server_fields();
create trigger review_photos_server_fields before insert or update on public.review_photos
  for each row execute function private.enforce_server_fields();
create trigger review_votes_server_fields before insert on public.review_votes
  for each row execute function private.enforce_server_fields();
create trigger reports_server_fields before insert on public.reports
  for each row execute function private.enforce_server_fields();
create trigger appeals_server_fields before insert on public.appeals
  for each row execute function private.enforce_server_fields();

-- 3 -------------------------------------------------------------------------
alter table public.reviews
  add constraint reviews_food_id_format check (food_id ~ '^[a-z0-9-]{3,120}$'),
  add constraint reviews_location_slug_format check (location_slug ~ '^[a-z0-9-]{2,60}$');

alter table public.review_photos
  add constraint review_photos_path_format check (
    storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9_-]{1,64}\.(webp|jpe?g)$'
  );

drop policy "reports insert" on public.reports;
create policy "reports insert" on public.reports for insert with check (
  reporter_id = auth.uid() and status = 'open' and resolved_by is null and resolved_at is null
);

drop policy "photos insert own" on public.review_photos;
create policy "photos insert own" on public.review_photos for insert with check (
  user_id = auth.uid() and private.can_post() and status = 'published'
  and exists (select 1 from public.reviews r where r.id = review_id and r.user_id = auth.uid())
  and storage_path like auth.uid()::text || '/%'
);

-- 4 -------------------------------------------------------------------------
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
  return new;
end;
$$;
revoke execute on function public.protect_profile_fields() from public, anon, authenticated;

create or replace function private.audit_profile_privileges() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role or new.status is distinct from old.status then
    insert into public.audit_log (actor_id, action, target, details)
    values (
      auth.uid(),
      'profile_privileges_changed',
      'profile:' || new.id,
      jsonb_build_object('role', jsonb_build_array(old.role, new.role), 'status', jsonb_build_array(old.status, new.status))
    );
  end if;
  return new;
end;
$$;
revoke execute on function private.audit_profile_privileges() from public, anon, authenticated;

create trigger profiles_audit_privileges after update on public.profiles
  for each row execute function private.audit_profile_privileges();
