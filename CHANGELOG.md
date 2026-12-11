# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-10

### Added

- Menu ingestion from McMaster's MacNutrition report: station discovery, report and label parsing, stable food IDs, catalogue with price history, label cache, retries with backoff, last-good-data fallback, run log.
- Official operating hours from the Hospitality Services hours feed.
- Explore page, natural-language search, composable filters with strict allergen mode, saved presets, grid/list views.
- Dish pages with nutrition, macro split, ingredients, allergens, official tags, availability, price history and similar dishes.
- Locations directory with open/closed status, station menus and a schematic campus map with building-based sorting.
- Community: magic-link sign-in, reviews, photos (metadata stripped), helpful votes, reports, public profiles, badges, follows, trending lists.
- Moderation queue, appeals and audit log; public data-health dashboard.
- Meal-plan tracker with the 2026–27 residence policy (50/50 Basic/Overhead), Flex and top-ups, forecasts, budgeting modes, reconciliation, transactions, charts, CSV export/import.
- Private food diary, nutrition goals with safeguards, weekly macro charts, saved meals, custom foods.
- Dish comparison, recommendations with explanations, in-app alerts.
- Installable PWA with offline menus; light and dark themes.
- Supabase schema with Row Level Security, storage policies and DB rate limits.
- CI (lint, typecheck, unit, e2e, ingestion tests) and a scheduled menu sync.
