# Architecture

```
                ┌──────────────────────────── GitHub Actions (cron) ───────────────────────────┐
                │  python -m macfoody_ingest  ──►  data/menus/YYYY-MM-DD.json                  │
macnutrition ──►│                                  data/foods.json   (catalogue, labels,      │
LibCal hours ──►│                                                    price history)            │
                │                                  data/hours.json                             │
                │                                  data/ingestion-runs.json                    │
                └───────────────────────────── commit + push ──────────────────────────────────┘
                                                      │  (deploy on push)
                                                      ▼
┌──────────────────────────────── Next.js app (Vercel or any Node host) ────────────────────────┐
│ Server components read data/*.json (ISR: 2–10 min)       Route handlers: /api/recommend,     │
│ src/lib: filters · query-parser · recommend · ratings     /api/items, /api/account/*,         │
│          budget · policies · nutrition · hours            /auth/callback, /pwa-icon           │
│ Client: localStorage store (tracker, diary, prefs)  ◄──►  Supabase (auth, reviews, photos,    │
│         service worker (offline menus)                     votes, reports, moderation; RLS)   │
└───────────────────────────────────────────────────────────────────────────────────────────────┘
```

## Key decisions

**Official data as versioned JSON, not a live database.** Menus are public, change once a day and are read-heavy. Committing them to the repo makes every change reviewable (`git diff data/`), keeps hosting free, survives source outages (the last good file stays), and lets the site be served from a CDN with ISR. The Postgres schema still contains normalized tables for official data (`food_items`, `menu_offerings`, `price_history`, …) so the pipeline can load into the database when scale requires it.

**Permanent records vs. daily offerings.** `foods.json` holds one record per stable food ID (`<location>-<slug>-<hash(location|name|serving unit)>`). Station names are excluded from the ID because stations rotate; the serving unit is included so variants stay separate. Daily files only reference food IDs.

**Private data stays on the device.** Balances, transactions, diary, goals and dietary profile live in `localStorage` (`src/lib/store.ts`), with export, import and delete. No server ever stores them. The database has owner-only tables for an opt-in sync later.

**Integer cents everywhere.** `src/lib/money.ts` parses user input directly into cents; allocations, tax and per-day budgets use integer arithmetic with explicit rounding rules.

**Versioned policy.** `src/lib/policies.ts` holds the 2026–27 rules with source URL and verification date. Transactions store the policy ID they were recorded under.

**Deterministic search and recommendations.** `query-parser.ts` turns phrases into a `FilterSpec`; `filters.ts` applies it; `recommend.ts` reuses the same engine for hard constraints, so recommendations can't violate a restriction. Each recommendation carries human-readable reasons. No paid AI APIs.

**Confidence-aware ratings.** Bayesian average (prior 3.5, weight 5) for dish ranking; Wilson lower bound for "most helpful" reviews.

**Multi-university ready.** IDs, tables and the ingestion pipeline carry a `university` key; McMaster-specific pieces (location list, policy, parser) are isolated modules. Adding a school means adding those three, not rewriting the app.

## Directory map

| Path | Contents |
| --- | --- |
| `ingestion/macfoody_ingest/` | `client.py` (polite HTTP), `parser.py` (pure HTML parsers), `normalize.py` (IDs, slugs, canonical allergens/tags), `pipeline.py` (sync + write), `hours.py` |
| `ingestion/tests/` | Pytest suite with saved HTML/JSON fixtures |
| `data/` | Synced datasets (see above) |
| `src/app/` | Routes (App Router) |
| `src/components/` | UI; `tracker/` holds the budget, transactions, nutrition and diary sections |
| `src/lib/` | Domain logic (framework-free, unit tested) and data access |
| `src/lib/supabase/` | Browser, server, public (cookie-less) clients and auth hook |
| `src/proxy.ts` | Supabase session refresh on community routes only |
| `supabase/migrations/` | Schema, RLS, triggers, storage policies |
| `tests/unit`, `tests/e2e` | Vitest and Playwright |

## Caching

- Explore, locations, map: `revalidate = 300` s. Food pages: generated on first request, revalidated every 600 s.
- Search, admin, APIs: dynamic.
- Service worker (`public/sw.js`): cache-first for static assets, network-first for page navigations with an offline fallback (max 40 pages). API, admin, auth, profile and settings are never cached. Private data is not in HTML, so cached pages contain none.
