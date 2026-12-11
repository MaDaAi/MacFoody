-- MacFoody initial schema
-- Conventions: UUID keys, integer cents for money, timestamptz everywhere,
-- university_id on institution-specific data, RLS enabled on every table.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Institutions
-- ---------------------------------------------------------------------------
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  timezone text not null default 'America/Toronto',
  email_domains text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  slug text not null,
  name text not null,
  unique (university_id, slug)
);

insert into public.universities (slug, name, email_domains) values ('mcmaster', 'McMaster University', '{mcmaster.ca}');

-- ---------------------------------------------------------------------------
-- Profiles (public community identity; no email stored here)
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('user', 'moderator', 'admin');
create type public.account_status as enum ('active', 'warned', 'restricted', 'banned');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text check (char_length(display_name) <= 40),
  avatar_path text,
  bio text check (char_length(bio) <= 280),
  university_id uuid references public.universities(id),
  verified_student boolean not null default false,
  role public.user_role not null default 'user',
  status public.account_status not null default 'active',
  show_badges boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('moderator', 'admin'));
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.can_post() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status in ('active', 'warned'));
$$;

-- Create a profile when someone signs up. Students with a verified
-- @mcmaster.ca address are marked as verified students.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text := regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g');
  candidate text;
  uni uuid;
begin
  if char_length(base) < 3 then base := 'student'; end if;
  candidate := left(base, 16) || '_' || substr(md5(new.id::text), 1, 5);
  select id into uni from public.universities where split_part(new.email, '@', 2) = any(email_domains) limit 1;
  insert into public.profiles (id, username, university_id, verified_student)
  values (new.id, candidate, uni, uni is not null and new.email_confirmed_at is not null);
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    update public.profiles p set verified_student = true
    from public.universities u
    where p.id = new.id and split_part(new.email, '@', 2) = any(u.email_domains);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_confirmed after update on auth.users
  for each row execute function public.handle_user_confirmed();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- Users may not change their own role, status or verification.
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    new.verified_student := old.verified_student;
    if not public.is_moderator() then new.status := old.status; end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles for each row execute function public.protect_profile_fields();

create table public.dietary_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  diets text[] not null default '{}',
  exclude_allergens text[] not null default '{}',
  strict_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.user_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followee_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

-- ---------------------------------------------------------------------------
-- Official food data (written by the ingestion job with the service role)
-- ---------------------------------------------------------------------------
create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  kind text not null,
  url text not null,
  notes text,
  last_verified_at timestamptz
);

create table public.dining_locations (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  slug text not null,
  name text not null,
  building text,
  description text,
  approx_lat double precision,
  approx_lng double precision,
  official_url text,
  meal_plans text,
  active boolean not null default true,
  unique (university_id, slug)
);

create table public.food_stations (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.dining_locations(id) on delete cascade,
  slug text not null,
  name text not null,
  unique (location_id, slug)
);

create table public.operating_hours (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.dining_locations(id) on delete cascade,
  date date not null,
  status text not null,
  opens time,
  closes time,
  note text,
  source_id uuid references public.data_sources(id),
  fetched_at timestamptz not null default now()
);
create index operating_hours_loc_date on public.operating_hours (location_id, date);

create table public.food_items (
  id text primary key, -- stable id from ingestion: <location>-<slug>-<hash>
  university_id uuid not null references public.universities(id),
  location_id uuid references public.dining_locations(id),
  name text not null,
  first_seen date not null,
  last_seen date not null,
  created_at timestamptz not null default now()
);
create index food_items_name_trgm on public.food_items using gin (to_tsvector('english', name));

create table public.food_variants (
  id uuid primary key default gen_random_uuid(),
  food_id text not null references public.food_items(id) on delete cascade,
  serving_unit text,
  serving_text text,
  unique (food_id, serving_unit)
);

create table public.nutrition_snapshots (
  id uuid primary key default gen_random_uuid(),
  food_id text not null references public.food_items(id) on delete cascade,
  basis text not null default 'per_serving' check (basis in ('per_serving', 'per_100g')),
  values jsonb not null,
  ingredients text,
  source_id uuid references public.data_sources(id),
  observed_at timestamptz not null default now()
);
create index nutrition_snapshots_food on public.nutrition_snapshots (food_id, observed_at desc);

create table public.menu_offerings (
  id uuid primary key default gen_random_uuid(),
  food_id text not null references public.food_items(id) on delete cascade,
  station_id uuid references public.food_stations(id),
  menu_date date not null,
  course text,
  price_cents integer check (price_cents is null or price_cents >= 0),
  nutrition_snapshot_id uuid references public.nutrition_snapshots(id),
  source_url text not null,
  fetched_at timestamptz not null,
  unique (food_id, station_id, menu_date, course)
);
create index menu_offerings_date on public.menu_offerings (menu_date);

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  food_id text not null references public.food_items(id) on delete cascade,
  price_cents integer not null check (price_cents >= 0),
  effective_date date not null,
  unique (food_id, effective_date)
);

create table public.allergens (key text primary key, label text not null);
insert into public.allergens values
  ('sesame','Sesame'),('soy','Soy'),('peanuts','Peanuts'),('mustard','Mustard'),('milk','Milk'),('wheat','Wheat'),
  ('fish','Fish'),('eggs','Egg'),('tree_nuts','Tree nuts'),('gluten','Gluten'),('shellfish','Shellfish'),('sulphites','Sulphites');

create table public.food_allergens (
  food_id text not null references public.food_items(id) on delete cascade,
  allergen text not null references public.allergens(key),
  source text not null default 'official' check (source in ('official', 'community')),
  primary key (food_id, allergen, source)
);

create table public.dietary_tags (key text primary key, label text not null);
insert into public.dietary_tags values ('halal','Halal'),('vegetarian','Vegetarian'),('vegan','Vegan'),('gluten_free','Gluten-free'),('kosher','Kosher');

create table public.food_dietary_tags (
  food_id text not null references public.food_items(id) on delete cascade,
  tag text not null references public.dietary_tags(key),
  source text not null default 'official' check (source in ('official', 'community')),
  primary key (food_id, tag, source)
);

create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  started_at timestamptz not null,
  finished_at timestamptz,
  status text not null,
  offerings integer not null default 0,
  new_foods integer not null default 0,
  errors jsonb not null default '[]'
);

-- ---------------------------------------------------------------------------
-- Community
-- ---------------------------------------------------------------------------
create type public.content_status as enum ('published', 'hidden', 'removed');

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  food_id text not null,
  food_name text not null check (char_length(food_name) <= 160),
  location_slug text not null check (char_length(location_slug) <= 60),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  overall smallint not null check (overall between 1 and 5),
  taste smallint check (taste between 1 and 5),
  portion smallint check (portion between 1 and 5),
  value smallint check (value between 1 and 5),
  body text check (char_length(body) <= 2000),
  visited_on date check (visited_on <= current_date + 1),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, food_id)
);
create index reviews_food on public.reviews (food_id) where status = 'published';
create index reviews_recent on public.reviews (created_at desc) where status = 'published';
create trigger reviews_touch before update on public.reviews for each row execute function public.touch_updated_at();

create table public.review_photos (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null unique,
  width integer check (width between 1 and 4096),
  height integer check (height between 1 and 4096),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now()
);

create table public.review_votes (
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  helpful boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);

create type public.report_kind as enum ('abuse', 'spam', 'incorrect_info', 'unavailable', 'allergen_discrepancy', 'other');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('review', 'photo', 'food', 'profile', 'location')),
  target_id text not null check (char_length(target_id) <= 200),
  kind public.report_kind not null,
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'open',
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open on public.reports (created_at) where status = 'open';

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null default auth.uid() references auth.users(id),
  target_type text not null,
  target_id text not null,
  action text not null check (action in ('hide', 'remove', 'restore', 'warn', 'restrict', 'ban', 'unban', 'resolve_report', 'dismiss_report', 'verify_correction')),
  reason text not null check (char_length(reason) between 3 and 1000),
  report_id uuid references public.reports(id),
  created_at timestamptz not null default now()
);

create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  action_id uuid not null references public.moderation_actions(id) on delete cascade,
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'open' check (status in ('open', 'upheld', 'overturned')),
  created_at timestamptz not null default now(),
  unique (user_id, action_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

create table public.audit_log (
  id bigserial primary key,
  actor_id uuid,
  action text not null,
  target text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Simple per-user rate limits enforced in the database.
create or replace function public.enforce_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  recent integer;
  max_per_hour integer := case tg_table_name when 'reviews' then 10 when 'reports' then 20 when 'review_photos' then 30 else 60 end;
  uid uuid;
begin
  -- Branch before touching NEW so each table only reads columns it has.
  if tg_table_name = 'reports' then uid := new.reporter_id; else uid := new.user_id; end if;
  execute format('select count(*) from public.%I where %I = $1 and created_at > now() - interval ''1 hour''',
    tg_table_name, case when tg_table_name = 'reports' then 'reporter_id' else 'user_id' end)
    into recent using uid;
  if recent >= max_per_hour then
    raise exception 'rate limit exceeded, please try again later' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger reviews_rate before insert on public.reviews for each row execute function public.enforce_rate_limit();
create trigger photos_rate before insert on public.review_photos for each row execute function public.enforce_rate_limit();
create trigger reports_rate before insert on public.reports for each row execute function public.enforce_rate_limit();

-- Moderation actions are logged to the audit log automatically.
create or replace function public.audit_moderation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, target, details)
  values (new.moderator_id, new.action, new.target_type || ':' || new.target_id, jsonb_build_object('reason', new.reason, 'report', new.report_id));
  return new;
end;
$$;
create trigger moderation_audit after insert on public.moderation_actions for each row execute function public.audit_moderation();

-- Public, aggregated rating stats (no user identifiers).
create view public.food_rating_stats with (security_invoker = false) as
select
  r.food_id,
  count(*)::int as review_count,
  round(avg(r.overall)::numeric, 2)::float as avg_overall,
  round(avg(r.taste)::numeric, 2)::float as avg_taste,
  round(avg(r.portion)::numeric, 2)::float as avg_portion,
  round(avg(r.value)::numeric, 2)::float as avg_value,
  (select count(*) from public.review_photos p join public.reviews r2 on r2.id = p.review_id
     where r2.food_id = r.food_id and p.status = 'published' and r2.status = 'published')::int as photo_count,
  count(*) filter (where r.overall = 1)::int as stars_1,
  count(*) filter (where r.overall = 2)::int as stars_2,
  count(*) filter (where r.overall = 3)::int as stars_3,
  count(*) filter (where r.overall = 4)::int as stars_4,
  count(*) filter (where r.overall = 5)::int as stars_5
from public.reviews r
where r.status = 'published'
group by r.food_id;

-- Public review feed with author's public identity and helpful counts.
create view public.review_feed with (security_invoker = false) as
select
  r.id, r.food_id, r.food_name, r.location_slug, r.overall, r.taste, r.portion, r.value, r.body, r.visited_on,
  r.created_at, r.updated_at, r.user_id,
  p.username, p.display_name, p.avatar_path, p.verified_student,
  (select count(*) from public.review_votes v where v.review_id = r.id and v.helpful)::int as helpful_count,
  (select count(*) from public.review_votes v where v.review_id = r.id)::int as vote_count,
  coalesce((select json_agg(json_build_object('id', ph.id, 'path', ph.storage_path, 'w', ph.width, 'h', ph.height) order by ph.created_at)
     from public.review_photos ph where ph.review_id = r.id and ph.status = 'published'), '[]'::json) as photos
from public.reviews r
join public.profiles p on p.id = r.user_id
where r.status = 'published' and p.status <> 'banned';

create view public.public_profiles with (security_invoker = false) as
select p.id, p.username, p.display_name, p.avatar_path, p.bio, p.verified_student, p.show_badges, p.created_at,
  (select count(*) from public.reviews r where r.user_id = p.id and r.status = 'published')::int as review_count,
  (select count(*) from public.review_photos ph where ph.user_id = p.id and ph.status = 'published')::int as photo_count,
  (select count(*) from public.review_votes v join public.reviews r on r.id = v.review_id where r.user_id = p.id and v.helpful)::int as helpful_received
from public.profiles p
where p.status <> 'banned';

-- ---------------------------------------------------------------------------
-- Meal plans, budgets, transactions and nutrition (opt-in cloud sync)
-- ---------------------------------------------------------------------------
create table public.meal_plan_types (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  code text not null,
  name text not null,
  unique (university_id, code)
);

create table public.meal_plan_policies (
  id text primary key, -- e.g. mcmaster-residence-2026-27-v1
  university_id uuid not null references public.universities(id),
  academic_year text not null,
  effective_from date not null,
  effective_to date not null,
  rules jsonb not null,
  source_url text not null,
  verified_at date not null
);

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_type_id uuid references public.meal_plan_types(id),
  policy_id text references public.meal_plan_policies(id),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now()
);

create table public.meal_plan_accounts (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('basic', 'overhead', 'flex', 'topup', 'commuter', 'card', 'cash', 'custom')),
  balance_cents bigint not null,
  balance_as_of date not null
);

create table public.budget_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  mode text not null default 'last_semester',
  reserve_cents bigint not null default 0 check (reserve_cents >= 0),
  savings_goal_cents bigint not null default 0 check (savings_goal_cents >= 0),
  weekly_budget_cents bigint check (weekly_budget_cents >= 0),
  excluded_weekdays smallint[] not null default '{}',
  away_ranges jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table public.spending_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  occurred_at timestamptz not null,
  location_slug text,
  listed_cents bigint not null check (listed_cents >= 0),
  tax_cents bigint not null default 0 check (tax_cents >= 0),
  total_cents bigint not null check (total_cents >= 0),
  method text not null,
  allocation jsonb not null,
  policy_id text references public.meal_plan_policies(id),
  category text,
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);
create index spending_transactions_user on public.spending_transactions (user_id, occurred_at desc);

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.spending_transactions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  food_id text,
  name text not null,
  price_cents bigint not null check (price_cents >= 0),
  qty integer not null default 1 check (qty between 1 and 100)
);

create table public.food_diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_date date not null,
  meal text not null,
  food_id text,
  name text not null,
  servings numeric(6,2) not null check (servings > 0),
  nutrition_snapshot jsonb not null, -- frozen at log time
  created_at timestamptz not null default now()
);
create index food_diary_user_date on public.food_diary_entries (user_id, entry_date);

create table public.nutrition_goals (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  category text not null default 'balanced',
  calories integer check (calories is null or calories >= 1200),
  protein_g integer check (protein_g between 0 and 400),
  carbohydrate_g integer,
  fat_g integer,
  fibre_g integer,
  sodium_mg integer,
  updated_at timestamptz not null default now()
);

create table public.favourites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  food_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

create table public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) <= 80),
  created_at timestamptz not null default now()
);

create table public.saved_meal_items (
  id uuid primary key default gen_random_uuid(),
  saved_meal_id uuid not null references public.saved_meals(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  food_id text,
  name text not null,
  servings numeric(6,2) not null check (servings > 0),
  nutrition_snapshot jsonb not null
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'universities','campuses','profiles','dietary_preferences','user_follows','data_sources','dining_locations',
    'food_stations','operating_hours','food_items','food_variants','nutrition_snapshots','menu_offerings',
    'price_history','allergens','food_allergens','dietary_tags','food_dietary_tags','ingestion_runs','reviews',
    'review_photos','review_votes','reports','moderation_actions','appeals','notifications','audit_log',
    'meal_plan_types','meal_plan_policies','meal_plans','meal_plan_accounts','budget_settings',
    'spending_transactions','transaction_items','food_diary_entries','nutrition_goals','favourites',
    'saved_meals','saved_meal_items'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Public reference data: anyone can read; only the service role writes (no policy = denied).
do $$
declare t text;
begin
  foreach t in array array[
    'universities','campuses','data_sources','dining_locations','food_stations','operating_hours','food_items',
    'food_variants','nutrition_snapshots','menu_offerings','price_history','allergens','food_allergens',
    'dietary_tags','food_dietary_tags','meal_plan_types','meal_plan_policies'
  ] loop
    execute format('create policy "public read" on public.%I for select using (true)', t);
  end loop;
end $$;

create policy "admins read ingestion runs" on public.ingestion_runs for select using (public.is_admin());

-- Profiles: the base table is only readable by the owner and moderators.
-- Everyone else uses the public_profiles view, which exposes no private fields.
create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_moderator());
create policy "update own profile" on public.profiles for update using (id = auth.uid() or public.is_moderator());

-- Private per-user data: owner only.
do $$
declare t text;
begin
  foreach t in array array[
    'dietary_preferences','meal_plans','meal_plan_accounts','budget_settings','spending_transactions',
    'transaction_items','food_diary_entries','nutrition_goals','favourites','saved_meals','saved_meal_items'
  ] loop
    execute format('create policy "owner all" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

create policy "notifications owner read" on public.notifications for select using (user_id = auth.uid());
create policy "notifications owner update" on public.notifications for update using (user_id = auth.uid());
create policy "notifications owner delete" on public.notifications for delete using (user_id = auth.uid());

create policy "follows read" on public.user_follows for select using (true);
create policy "follows own" on public.user_follows for insert with check (follower_id = auth.uid());
create policy "unfollow own" on public.user_follows for delete using (follower_id = auth.uid());

-- Reviews
create policy "reviews visible" on public.reviews for select using (status = 'published' or user_id = auth.uid() or public.is_moderator());
create policy "reviews insert own" on public.reviews for insert with check (user_id = auth.uid() and public.can_post() and status = 'published');
create policy "reviews update own" on public.reviews for update using (user_id = auth.uid() or public.is_moderator())
  with check (public.is_moderator() or (user_id = auth.uid() and status = 'published'));
create policy "reviews delete own" on public.reviews for delete using (user_id = auth.uid() or public.is_admin());

create policy "photos visible" on public.review_photos for select using (status = 'published' or user_id = auth.uid() or public.is_moderator());
create policy "photos insert own" on public.review_photos for insert with check (
  user_id = auth.uid() and public.can_post()
  and exists (select 1 from public.reviews r where r.id = review_id and r.user_id = auth.uid())
  and storage_path like auth.uid()::text || '/%'
);
create policy "photos moderate" on public.review_photos for update using (public.is_moderator());
create policy "photos delete own" on public.review_photos for delete using (user_id = auth.uid() or public.is_moderator());

create policy "votes read" on public.review_votes for select using (true);
create policy "votes insert own" on public.review_votes for insert with check (
  user_id = auth.uid() and public.can_post()
  and not exists (select 1 from public.reviews r where r.id = review_id and r.user_id = auth.uid()) -- no self-votes
);
create policy "votes update own" on public.review_votes for update using (user_id = auth.uid());
create policy "votes delete own" on public.review_votes for delete using (user_id = auth.uid());

-- Reports & moderation
create policy "reports insert" on public.reports for insert with check (reporter_id = auth.uid() and status = 'open');
create policy "reports read own or mod" on public.reports for select using (reporter_id = auth.uid() or public.is_moderator());
create policy "reports moderate" on public.reports for update using (public.is_moderator());

create policy "mod actions read" on public.moderation_actions for select using (
  public.is_moderator() or (target_type = 'profile' and target_id = auth.uid()::text)
);
create policy "mod actions insert" on public.moderation_actions for insert with check (public.is_moderator() and moderator_id = auth.uid());

create policy "appeals own" on public.appeals for insert with check (user_id = auth.uid());
create policy "appeals read" on public.appeals for select using (user_id = auth.uid() or public.is_moderator());
create policy "appeals moderate" on public.appeals for update using (public.is_moderator());

create policy "audit admins" on public.audit_log for select using (public.is_admin());

grant select on public.food_rating_stats, public.review_feed, public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: review photos (public read; users write only under their own folder)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', true, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "review photos read" on storage.objects for select using (bucket_id = 'review-photos');
create policy "review photos upload own" on storage.objects for insert to authenticated with check (
  bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post()
);
create policy "review photos delete own" on storage.objects for delete to authenticated using (
  bucket_id = 'review-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator())
);
