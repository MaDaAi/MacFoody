<p align="center">
  <img src="public/icon.svg" width="96" alt="MacFoody logo" />
</p>

<h1 align="center">MacFoody</h1>

<p align="center"><strong>Eat smarter at Mac.</strong></p>

<p align="center">
  Discover campus food, compare meals and manage your meal plan — all in one place.
</p>

<p align="center">
  <a href="https://macfoody.vercel.app"><strong>Visit MacFoody</strong></a> ·
  <a href="#features">Features</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#documentation">Documentation</a>
</p>

<p align="center">
  <a href="https://github.com/MaDaAi/MacFoody/actions/workflows/ci.yml"><img alt="Continuous integration" src="https://github.com/MaDaAi/MacFoody/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://github.com/MaDaAi/MacFoody/actions/workflows/sync-menus.yml"><img alt="Menu synchronization" src="https://github.com/MaDaAi/MacFoody/actions/workflows/sync-menus.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="MIT license (code)" src="https://img.shields.io/badge/code_license-MIT-86204f" /></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" />
</p>

> **Development status:** MacFoody is under active development and supports invite-only testing. Access to the hosted app may require an invitation.

## About

MacFoody is a student-built progressive web app designed to make dining at McMaster University easier. Instead of switching between menu reports, operating hours and a separate budgeting tool, students can discover what is being served, check whether it meets their needs, compare options and keep track of spending in one interface.

The project brings together automated data ingestion, a rule-based search engine, community features and on-device financial and nutrition tracking.

MacFoody is an independent student project. It is **not affiliated with, endorsed by or operated by McMaster University**.

## Features

| Feature | What MacFoody offers |
| --- | --- |
| **Campus food discovery** | Daily published menus, prices, dining locations, station hours, open/closed status, favourites and a campus map with building-based sorting. |
| **Smart search** | Natural-language queries, saved filters and personalised recommendations. Search by price, nutrients, dietary labels, ingredients/allergens, location and serving time. Strict mode excludes dishes with missing relevant information. |
| **Meal comparison** | Detailed dish pages with nutrition, ingredients, dietary classifications, price history and reviews. Compare up to four dishes side by side. |
| **Meal-plan budgeting** | Manually enter a TouchNet balance, log purchases, view daily spending estimates, reconcile transactions and forecast the remaining balance. Supports residence, commuter and custom budgets, with CSV import/export. |
| **Community** | Google sign-in, public profiles, student reviews, photo submissions, helpful votes, following and ratings for taste, portion and value. |
| **Optional food diary** | On-device meal logging, serving adjustments, custom foods, saved meals, weekly summaries and configurable nutrition goals. Tracking can be disabled. |
| **Installable web app** | Responsive light/dark interface, home-screen installation on supported devices and offline access to recently viewed menus when available. |

### Search in everyday language

```text
halal meals under $12 at Centro
at least 30 g protein
dairy-free breakfast
```

Queries are translated into structured filters by a deterministic parser, without a paid generative AI API. Dietary classifications are drawn from published labels rather than guessed from a dish's name.

## Engineering highlights

- **Automated data pipeline** — A Python ingestion job parses published menus, nutrition labels and operating hours into versioned JSON snapshots. GitHub Actions schedules regular refreshes and catch-up runs when the current day's menu is missing. Failed syncs preserve the last good data.
- **Traceable information** — Source links, retrieval timestamps, HTTP metadata and content fingerprints provide a record of where menu information came from. Missing values remain unknown, and suspicious nutrition figures are excluded from nutrition rankings.
- **Constraint-aware recommendations** — Search and recommendations share the same filter engine. Dish rankings use confidence-weighted ratings rather than relying on raw star averages alone.
- **Versioned budgeting logic** — Meal-plan policies are separated from the UI, and currency calculations use integer cents to avoid floating-point rounding errors. Budget estimates are based on manually entered balances, not access to university accounts.
- **Privacy and community safeguards** — Tracker and diary records are stored locally by default. Supabase uses row-level security for community data; the app includes content reporting, a language filter, photo screening and moderator approval, account export/deletion and a moderation audit log.
- **Automated quality checks** — CI runs linting, TypeScript checks, unit tests, browser-based end-to-end tests, accessibility tests, dependency checks, licence-notice checks and Python ingestion tests.

## Architecture

```mermaid
flowchart LR
    A[Published menus and hours] --> B[Python ingestion]
    B --> C[Versioned JSON snapshots]
    C --> D[Next.js application]
    D <--> E[Supabase community services]
    D <--> F[On-device tracker and diary]
    G[GitHub Actions] --> B
```

| Layer | Technologies |
| --- | --- |
| Frontend and server | Next.js 16 (App Router), React 19, TypeScript |
| UI and visualisation | Tailwind CSS 4, Lucide, Recharts |
| Community backend | Supabase Auth, PostgreSQL, Storage, Row Level Security |
| Data ingestion | Python 3.12, httpx, BeautifulSoup |
| Testing | Vitest, Playwright, axe-core, Pytest |
| Deployment and automation | Vercel, GitHub Actions |

See [Architecture](docs/ARCHITECTURE.md) for the full data flow, caching strategy and design decisions.

## Getting started

### Prerequisites

- Node.js 20.9+ (Node.js 22 is used in CI)
- npm
- Python 3.12 for menu ingestion

### Run locally

```bash
git clone https://github.com/MaDaAi/MacFoody.git
cd MacFoody
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Repository access is required to clone the project. The included menu snapshots allow local development without connecting Supabase; snapshots may be out of date.

### Configure community features (optional)

1. Create a Supabase project and apply the migrations in [`supabase/migrations/`](supabase/migrations/).
2. Configure Google OAuth in Supabase. Add the application's `/auth/callback` URL to the allowed redirects.
3. Copy [`.env.example`](.env.example) to `.env.local` and configure the following values:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used for privileged account operations |
| `TESTER_EMAILS` | Optional server-only list of invited tester email addresses |

Never commit real credentials or tester email addresses. Google is the implemented sign-in provider; Apple sign-in is planned.

See [Deployment](docs/DEPLOYMENT.md) for the hosting and migration instructions. Use the Google OAuth configuration rather than the older email sign-in setup.

### Refresh menus locally

From the repository root:

```bash
cd ingestion
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m macfoody_ingest --data-dir ../data
```

On Windows, use `.venv\Scripts\python.exe` in place of `.venv/bin/python`.

### Development commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Build and serve the production app |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check TypeScript |
| `npm test` | Run unit tests |
| `npm run test:coverage` | Generate unit test coverage |
| `npm run test:e2e` | Run browser tests after a production build (install Chromium with `npx playwright install chromium`) |
| `npm run notices:check` | Verify third-party licence notices |

For Python tests, install `requirements-dev.txt` in the ingestion environment and run `python -m pytest` from `ingestion/`.

## Project structure

```text
MacFoody/
├── src/app/              Next.js pages and API routes
├── src/components/       UI and feature components
├── src/lib/              Search, budgeting, nutrition and data logic
├── ingestion/            Python menu and hours ingestion pipeline
├── data/                 Versioned menu and metadata snapshots
├── supabase/migrations/  Database schema and security policies
├── tests/                Unit and browser tests
├── public/               App assets and service worker
├── docs/                 Engineering documentation
└── .github/workflows/    CI, monitoring and scheduled data synchronization
```

## Data sources and limitations

MacFoody uses published information from:

- [MacNutrition](https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today) — menus, prices, nutrition, ingredients, allergens and dietary classifications.
- [Hospitality Services](https://hospitality.mcmaster.ca/maceats/open-now/) — dining locations and hours.
- [Residence meal-plan information](https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/) — published policy used for budgeting estimates.

Menus are provided for planning, not live inventory. Some outlets do not publish full nutrition data. Prices, menus, ingredients, labels and hours may change, and published values can contain errors. Confirm food allergies and dietary requirements with dining staff before ordering.

The meal-plan tracker is an estimate and **does not connect to MacCard, MacID or TouchNet accounts**. The official account balance remains the source of truth.

Read the [data-source and verification notes](docs/DATA_SOURCES.md) for coverage, retrieval methods and known limitations.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Data sources and verification](docs/DATA_SOURCES.md)
- [Database](docs/DATABASE.md)
- [API](docs/API.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

## License and attribution

Copyright © 2026 Mansoor Alakoozai.

The source code is licensed under the [MIT License](LICENSE). Published third-party menu, nutrition, allergen and operating-hours data is **not** included in the MIT licence and remains the property of its respective owner. See [Third-party notices](THIRD_PARTY_NOTICES.md) for software and font licences.

MacFoody is currently developed as an independent student project for non-commercial student use. References to McMaster University and its dining services identify the campus and sources of information and do not imply an official partnership.
