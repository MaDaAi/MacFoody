# Roadmap

Status legend: ✅ implemented and tested · 🟡 implemented, needs a live Supabase project to exercise end to end · ⬜ planned

## Phase 1: Foundation and research ✅

- ✅ Repository, architecture, data-source investigation (see DATA_SOURCES.md)
- ✅ Ingestion proof of concept (Centro) verified against the official site, then all 9 locations
- ✅ Database schema with RLS
- ✅ Test infrastructure: Pytest (40), Vitest (62), Playwright (38 across desktop + mobile)

## Phase 2: Food discovery MVP ✅

- ✅ Daily menu sync with retries, backoff, label cache, change logging and last-good fallback
- ✅ Explore, search (natural language + filters), dish pages, locations, favourites
- ✅ Dietary/allergen filtering with strict mode; official-only classifications

## Phase 3: Community 🟡

- 🟡 Google sign-in (Apple planned), profiles, reviews, photos, helpful votes, reports, follows, badges
- 🟡 Moderation queue, appeals, audit log
- ⬜ Automated spam heuristics beyond rate limits
- ⬜ Server-side image moderation

## Phase 4: Financial tracking ✅

- ✅ Residence/commuter/custom plans with the verified 2026–27 policy
- ✅ Transactions, reconciliation, forecasts, budgeting modes, CSV export/import, charts
- ⬜ Opt-in encrypted cloud sync of tracker data across devices

## Phase 5: Nutrition ✅

- ✅ Diary with snapshots, servings, custom foods, saved meals, goals with safeguards, weekly charts
- ✅ Comparison tool and deterministic recommendations with explanations

## Phase 6: Campus integration ✅ / ⬜

- ✅ Official hours, open-now, schematic map, building-based sorting
- ✅ In-app alerts (favourites on today's menu, low balance, over budget)
- ⬜ Web push notifications
- ⬜ Hours-change detection between syncs

## Phase 7: Production readiness

- ✅ Installable PWA with offline menus
- ✅ Security headers, CSP, same-origin checks, RLS, rate limits
- ⬜ Deploy to a public URL (needs owner approval and accounts)
- ⬜ Third-party accessibility audit with assistive technology
- ⬜ Load testing

## Phase 8: Future

- ⬜ Real future menus, if the source starts publishing them per date
- ⬜ Load official data into Postgres for SQL-side search at larger scale
- ⬜ Additional universities (new location list + policy + parser module)
- ⬜ Receipt scanning, native apps
