# API

All endpoints are same-origin route handlers in `src/app`. Inputs are validated; IDs must match `^[a-z0-9-]{3,120}$`.

## `GET /api/recommend`

Personalised or category recommendations from today's menu. Preferences travel with the request and are not stored.

| Param | Description |
| --- | --- |
| `cat` | `for_you` (default), `best_value`, `top_rated`, `affordable`, `high_protein`, `new_to_try`, `within_budget` |
| `diet` | comma list of `halal,vegetarian,vegan,gluten_free,kosher` |
| `no` | comma list of allergens to exclude: `sesame,soy,peanuts,mustard,milk,wheat,fish,eggs,tree_nuts,gluten,shellfish,sulphites` |
| `strict` | `1` hides items with unknown allergen/dietary info |
| `fav`, `favloc` | favourite food IDs / location slugs |
| `budget` | remaining budget in cents (for `within_budget`) |
| `protein` | `1` to boost high-protein dishes |

Response: `{ date, recommendations: [{ item, reasons[], warnings[], stats }] }`.

## `GET /api/items?ids=a,b,c`

Up to 20 food IDs. Returns each item's latest offering, scheduled dates and rating stats: `{ items: [{ id, item, scheduled, stats, food }] }`.

## `GET /api/account/export`

Signed-in only. Downloads the user's community data (profile, reviews, photos, votes, reports, follows, appeals, notifications) as JSON. Rate limited.

## `POST /api/account/delete`

Signed-in only, same-origin only, body `{"confirm":"DELETE"}`. Deletes uploaded photos and the auth user; all rows cascade. Needs `SUPABASE_SERVICE_ROLE_KEY` on the server.

## `POST /api/terms`

Body `{ "version": "YYYY-MM-DD", "agreed": true, "age13": true }` (both flags required, else 400) (must equal the current terms version, else 409). Records that the signed-in user accepted it. Until they do, pages redirect to `/terms/accept?next=…` and member API routes return 403 with `code: "terms"`. Export and delete stay available.

## `POST /api/reviews`

Signed-in, same-origin, account able to post. Body `{foodId, overall, taste, portion, value, body, visitedOn}` (stars 1–5 or null). Creates or updates the user's review of that dish; the dish name and location come from the catalogue. Text with swearing, slurs, sexual language, self-harm taunts, links, email addresses or phone numbers is refused with `422`. Reviews can't be written to Supabase directly.

## `DELETE /api/reviews/{id}`

Deletes the user's own review (admins: any) and its photo files in both buckets.

## `POST /api/reviews/{id}/photos`

Multipart field `photo`, at most 4 MB, up to 4 photos per review. The server checks the file signature (JPEG/PNG/WebP only), decodes it fully, refuses animated or tiny images, and re-encodes it to WebP (metadata removed) plus a 480 px thumbnail. It's stored in the private `review-photos-pending` bucket with status `pending`. Refused files get `415`.

## `GET /api/moderation/photos` · `POST /api/moderation/photos`

Moderators only (404 for everyone else). `GET` lists pending photos with 10-minute signed links. `POST {id, action: approve|reject|hide|remove, reason?, reportId?}`: approve moves the files to the public bucket; hide moves them back to the private bucket; reject/remove deletes them. Each action is logged.

## `PATCH /api/profile`

Signed-in, same-origin. Body `{username, displayName, bio, showBadges}`. Username, display name and bio go through the language filter (display name and bio also the link/contact filter) and can only be changed here.

## `GET /auth/callback?code=…&next=/path`

Completes Google sign-in (OAuth code exchange). `next` must be a same-site relative path.

## `GET /pwa-icon/{180|192|512}[?maskable=1]`

PNG app icons generated at the edge of the request.

## Search URL parameters (`/search`)

`q` (free text, parsed as natural language), `diet`, `no`, `strict=1`, `loc`, `station`, `period` (`breakfast,lunch,dinner`), `price_min`, `price_max` (dollars), `{calories|protein_g|carbohydrate_g|fat_g|fibre_g|sugar_g|sodium_mg}_{min|max}`, `rating_min`, `reviews_min`, `photos=1`, `open=1`, `near=<building code>`, `date=YYYY-MM-DD`, `sort` (`relevance,rating,price_asc,price_desc,protein_desc,protein_per_dollar,calories_asc,name`), `view=list`, `page`.

## Community data (Supabase)

The browser reads Supabase directly with the anon key; Row Level Security enforces permissions. Public text and photos (reviews, review photos, username, display name, bio) are written only through the API routes above, so the language filter and photo checks can't be skipped. Public reads use the `review_feed`, `food_rating_stats` and `public_profiles` views.
