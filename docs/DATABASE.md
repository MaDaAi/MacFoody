# Database

Schema: [`supabase/migrations/`](../supabase/migrations/) (`20261210000000_init.sql`, then `20261210010000_harden_security.sql`). PostgreSQL on Supabase, Row Level Security enabled on **every** table.

## Groups of tables

| Group | Tables | Access |
| --- | --- | --- |
| Institutions | `universities`, `campuses` | public read |
| Official food data | `data_sources`, `dining_locations`, `food_stations`, `operating_hours`, `food_items`, `food_variants`, `nutrition_snapshots`, `menu_offerings`, `price_history`, `allergens`, `food_allergens`, `dietary_tags`, `food_dietary_tags` | public read, service-role write |
| Ingestion | `ingestion_runs` | admins |
| Identity | `profiles`, `dietary_preferences`, `user_follows` | profiles hold no private data (email stays in `auth.users`); non-banned profiles are readable, only owners/moderators can edit |
| Community | `reviews`, `review_photos`, `review_votes`, `reports`, `moderation_actions`, `appeals`, `notifications`, `audit_log` | see policies below |
| Money & nutrition (opt-in sync) | `meal_plan_types`, `meal_plan_policies`, `meal_plans`, `meal_plan_accounts`, `budget_settings`, `spending_transactions`, `transaction_items`, `food_diary_entries`, `nutrition_goals`, `favourites`, `saved_meals`, `saved_meal_items` | owner only |

## Conventions

- UUID primary keys (`gen_random_uuid()`), except `food_items.id`, which is the stable text ID from ingestion.
- Money: `integer`/`bigint` cents with `check (>= 0)`. No floats.
- `food_allergens.source` / `food_dietary_tags.source` distinguish `official` from `community`, so community input can never masquerade as official.
- `nutrition_snapshots` and `food_diary_entries.nutrition_snapshot` freeze values at the time they were observed/logged.
- `meal_plan_policies` are versioned rows (`id` like `mcmaster-residence-2026-27-v1`); transactions reference the policy they used.

## Security model

- `private.is_moderator()`, `private.is_admin()`, `private.can_post()` are `security definer` helpers used by policies. They live in a schema that isn't exposed through the API, so they can't be called via `/rest/v1/rpc`.
- Trigger functions can't be executed directly by API roles.
- Users can't change their own `role`, `status` or `verified_student` (trigger `protect_profile_fields`).
- Reviews: anyone reads published ones; authors read their own; only the server (service role, via `/api/reviews`) inserts, edits or deletes them, after the language and link filters; moderators can change status. One review per user per dish (`unique (user_id, food_id)`).
- Profiles: signed-in clients can't change `username`, `display_name` or `bio` (trigger `protect_profile_fields`); `/api/profile` does, after the language and link filters.
- Votes: no voting on your own review.
- Photos: only the server uploads. New photos go to the private `review-photos-pending` bucket with `review_photos.status = 'pending'` and become public (moved to `review-photos`) only when a moderator approves them. Hidden photos move back to the private bucket; removed ones are deleted. Both buckets accept WebP only, up to 5 MB. Neither bucket can be listed or written by clients; approved photos are served only by their public URL. Photo rows default to `pending` and can only be deleted by the server, which removes the files too.
- Reports: anyone signed in can file; only moderators read others' reports.
- Rate limits in the database: 10 reviews, 30 photos, 20 reports per user per hour.
- Every moderation action is copied into `audit_log` by trigger.
- Public views (`review_feed`, `food_rating_stats`, `public_profiles`) use `security_invoker`, so Row Level Security always applies. They expose usernames and aggregates only, never emails.
- The Supabase security advisor reports 0 findings after the hardening migration.

## New users

`handle_new_user()` creates a profile with a generated username on sign-up and links the university by email domain. `verified_student` becomes true only once a `@mcmaster.ca` address is confirmed.

## Making an admin

```sql
update public.profiles set role = 'admin' where username = 'your_username';
```
