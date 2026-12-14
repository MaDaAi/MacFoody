<p align="center">
  <img src="public/icon.svg" width="72" alt="MacFoody logo" />
</p>

<h1 align="center">MacFoody</h1>
<p align="center"><strong>Eat smarter at Mac.</strong></p>
<p align="center"><a href="https://macfoody.vercel.app"><strong>macfoody.vercel.app</strong></a></p>

<p align="center">
  <a href="https://github.com/MaDaAi/MacFoody/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/MaDaAi/MacFoody/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://github.com/MaDaAi/MacFoody/actions/workflows/sync-menus.yml"><img alt="Menu sync" src="https://github.com/MaDaAi/MacFoody/actions/workflows/sync-menus.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-a3214f" /></a>
</p>

MacFoody is a free, community-driven campus food app for McMaster University students. It answers the questions you have at lunchtime:

- **What can I eat on campus today, and where?** Today's menus from every dining location that publishes nutrition data, with official hours.
- **How much does it cost, and does it fit my diet?** Prices, full nutrition, ingredients, allergens and official Halal / Vegetarian / Vegan / Gluten-free classifications, with a composable filter engine and a strict mode.
- **Is it worth it?** Student reviews, photos and confidence-weighted ratings.
- **Can I afford it?** Every dish shows what it takes from your TouchNet balance on a residence meal plan (half the price, no tax), and a simple tracker tells you how much you can spend today to make your plan last.
- **Does it fit my goals?** An optional, private food diary with macro tracking.

> MacFoody is an independent student project. It is **not affiliated with, endorsed by or operated by McMaster University**.

## Features

| Area | What works today |
| --- | --- |
| Explore | Homepage with today's menu summary, open-now locations, best value, affordable, high-protein, top-rated and new dishes, plus personalised picks |
| Search | Natural-language search ("halal meals under $12 at Centro", "at least 30 g protein", "dairy-free breakfast"), deterministic and free, plus a full filter panel: diets, allergen exclusions, strict mode, price, 7 nutrient ranges, location, station, meal period, open now, near a building, rating, reviews, photos; saved presets; grid/list views |
| Dish pages | Price, serving, full nutrition and macro split, ingredients, allergens, official tags, rating distribution, reviews, availability, price history, similar dishes, source link and freshness |
| Locations | Directory of 21 outlets with official hours and open/closed status, per-station menus, schematic campus map with "I'm near…" building picker (no location permission needed) |
| Community | "Continue with Google" sign-in (no passwords stored; never your MacID; Apple planned), random public usernames that never reveal your email, reviews with taste/portion/value ratings, photo uploads with metadata stripping, helpful votes, reporting, public profiles, badges, following, trending and most-reviewed lists |
| Tracker | Two-step setup from your TouchNet 360 balance, a daily "you can still spend" number and one-tap logging; under Details: residence / commuter / custom budgets, versioned 2026–27 policy, Basic/Overhead/Flex/top-up accounts, daily/weekly/monthly budgets, run-out forecast, projected end balance, excluded weekdays and time away, budgeting modes, reconciliation, transaction history with charts, CSV export/import |
| Nutrition | Food diary with serving adjustments, custom foods, saved meals, goals with safety checks, weekly macros; can be fully disabled or have calories hidden |
| Compare | Up to four dishes side by side, differences highlighted without declaring a "winner" |
| Admin | Public ingestion/data-health dashboard and a moderator queue (reports, hide/remove, warn/restrict/ban, appeals) with an audit log |
| PWA | Installable on Android, iOS, Windows, macOS and Linux; recently viewed menus work offline and are labelled as possibly outdated |

## How the data works

Official menu data is scraped from McMaster's public [MacNutrition menu report](https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today) by a Python job in [`ingestion/`](ingestion/) and stored as versioned JSON in [`data/`](data/). A GitHub Actions workflow refreshes it just after midnight, early morning and late morning (America/Toronto). Hours come from the Hospitality Services "Open Now" feed. See [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) for what was verified and what wasn't.

Rules MacFoody follows:

- Nothing is fabricated. Missing prices and nutrition values stay missing.
- A dish is only "Halal", "Vegan", etc. when the official label says so, never inferred from its name.
- Community reports never overwrite official allergen data.
- Private financial and nutrition data stays on the user's device.

## Tech stack

Next.js 16 (App Router, TypeScript, React 19), Tailwind CSS 4, Recharts, Lucide icons, Supabase (Postgres, Auth, Storage, Row Level Security), Python 3.12 (httpx, BeautifulSoup) for ingestion, Vitest, Pytest and Playwright for tests, GitHub Actions for CI and scheduled syncs.

## Getting started

```bash
git clone https://github.com/MaDaAi/MacFoody.git
cd MacFoody
npm install
npm run dev
```

Open http://localhost:3000. The repository includes a recent menu snapshot, so the app works immediately. Community features are off until you connect Supabase (see below).

### Refresh the menu data

```bash
cd ingestion
python -m venv .venv
.venv/bin/pip install -r requirements.txt   # Windows: .venv\Scripts\pip
.venv/bin/python -m macfoody_ingest --data-dir ../data
```

### Connect community features (optional)

1. Create a free Supabase project.
2. Apply the migrations in [`supabase/migrations/`](supabase/migrations/) with `supabase db push`, or run them in order in the SQL editor.
3. In Authentication settings, enable email sign-in with confirmation and add `<your-site>/auth/callback` to the redirect URLs.
4. Copy `.env.example` to `.env.local` and fill in the URL and keys.
5. Make yourself an admin: `update profiles set role = 'admin' where username = 'your_username';`

Full instructions are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright, desktop + mobile), run after `npm run build` |
| `cd ingestion && python -m pytest` | Ingestion tests against saved fixtures |

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Data sources & verification](docs/DATA_SOURCES.md)
- [Database](docs/DATABASE.md)
- [API](docs/API.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## License

Code is released under the [MIT License](LICENSE). Menu, nutrition and hours data in `data/` is published by McMaster University Hospitality Services and remains theirs; it is included for convenience and is **not** covered by the MIT license. MacFoody is an independent, non-commercial student project and is not affiliated with or endorsed by McMaster University; "McMaster" is used only to describe whose menus these are.

Third-party software and fonts are listed with their licences in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (regenerate with `npm run notices`).
