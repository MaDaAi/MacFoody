# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `setup.sh`, `start.sh` and `save.sh`: one command each to set up a computer, open the app, and save changes to the live site.
- "Try something new" row at the top of the home page: dishes from today's menu you haven't logged, bought or saved, in a new random order every day (at most two per location at the front, no sides or add-ons). Diet and allergen settings still apply.
- First-open agreement for people using MacFoody without an account: two unticked boxes (read and agree to the Terms, Privacy Policy and Guidelines; 13 or older) before the app can be used, shown again when the terms change. Legal pages stay readable before agreeing.
- "Today at Mac" card: the first time you open the home page each day (only when today's menu is in), a short card shows three picks: most protein per dollar, most filling for the price, and the cheapest full meal. "Don't show this again" turns it off; Settings can turn it back on.
- Food log rings: swipe between calories, protein, carbs and fat (or tap the dots). "Show more nutrients" lists saturated fat, cholesterol, sodium, fibre, sugar, vitamin C, calcium and iron; sodium, sugar and saturated fat goals count as limits ("over limit" instead of "goal reached").
- Food log shows how the day is going at a glance: a calorie ring ("kcal left" against your goal) and protein, carbs and fat bars, with a shortcut to set goals when none are set.

### Changed

- README is a short step-by-step guide; the full project description moved to `docs/OVERVIEW.md`.
- Dish cards no longer repeat "Officially Halal" (or other diets) under the diet tag, and "Try something new" cards drop the "haven't logged" note; only "New on the menu today" stays.
- Menu sync runs on GitHub 7 times a day, every 3 hours from 00:05 Toronto time; the on-campus computer only steps in when GitHub falls behind. Data-only sync commits no longer run the full test suite (a weekly run still checks new dish names).
- "Trending this fortnight" is now "Trending the last 2 weeks".
- Home page: the big banner is gone. It now opens with a plain "Today's menu" heading, quick filters and the food rows, with shorter titles and no extra explanations. The duplicate "Dining locations" grid and the community promo card were removed.
- Tracker has three tabs that fit on a phone: Money, History and Food. Food combines the food log and the weekly nutrition view; old #diary and #nutrition links still work.
- Profile shows your name, bio and badge with an "Edit profile" button; the edit form opens only when needed. Sign out, export and delete account sit in a collapsed "Account" section.
- Light/dark mode moved to Settings (with a "Match my phone" option); the header button is gone.
- "I'm near" building picker moved onto the Locations list, which sorts open places by walking time.

### Removed

- Campus map page (`/map`) and its schematic drawing.

- Food log is one list with a single "Add food" button. Breakfast, lunch, dinner and snack are optional tags (in the log dialog and the diary) instead of a required choice; untagged food is just logged for the day.

### Fixed

- Menu sync on GitHub no longer fails for minutes when McMaster's menu site can't be reached from outside campus; it skips in seconds and picks up again on its own once the site is reachable.
- The phone status bar now switches colour as soon as you change light/dark mode, without a refresh.
- The first card in the home page rows no longer sits flush against the screen edge.
- Phones no longer zoom in when you tap the search bar or any other text field, and the page can no longer be swiped sideways.

- "We've updated our terms" screen: after a significant change to the Terms of Use, Privacy Policy or Community Guidelines, signed-in people see what changed, with links to the full documents, and must agree before using their account again. Anyone who doesn't agree can sign out, download their data or delete their account.
- Team section on the About page (Instagram, GitHub and LinkedIn).
- New accounts agree to the Terms of Use, Privacy Policy and Community Guidelines on their own screen right after sign-up: two unticked boxes (read and agree; 13 or older) must be ticked before the account can be used. Signing in alone no longer counts as agreeing.
- Invite-only testing: while the hosting setting `TESTER_EMAILS` lists emails, every page needs a Google sign-in with one of them. Uninvited sign-ins are signed out and their new account is deleted.
- Privacy policy covers purpose, retention, safeguards, data breaches, opt-out and third parties in full.
- Language filter: reviews, usernames, display names and bios with swearing, slurs or sexual language (including disguised spellings) aren't saved, and the writer is asked to rephrase.
- Link and contact filter: reviews, display names and bios can't contain web links, email addresses or phone numbers (the guidelines already ban spam and personal information).
- Photo safety: a nudity check runs on the device before upload; the server only accepts real JPEG, PNG or WebP images and re-encodes them; every new photo stays private until a moderator approves it in the new approval queue on the admin page.

### Changed

- The language filter now also catches words hidden with invisible characters or accents, more insults and self-harm taunts ("kys"), and no longer blocks food words such as shiitake, cumin and Jongga kimchi.
- Review lists load small thumbnails and open the full photo on tap, and stored photos are smaller (1280 px), so pages load faster and use far less data.
- Photos can only be deleted through the app (so approved files never stay online after their review is gone), the public photo folder can't be listed, and new photo rows default to waiting for approval.
- Server functions run in Montréal (yul1), next to the database.
- The student badge now says "@mcmaster.ca email".
- New berry and amber palette, logo and app icon colours, so the app no longer uses McMaster's brand maroon and gold.

- "I don't eat" in the dietary profile and search filters: hide dishes officially labelled halal, vegetarian, vegan or gluten-free. Dishes without official labels are shown with a note, or hidden in strict mode. Search understands "non-halal" and "not halal".
- Phone tab bar redesigned as a floating frosted-glass pill. The highlight slides to the current tab, and you can tap a tab or slide your finger along the bar to switch.
- A clear "Back" button at the top left of every page below the main tabs (dish, location, search, settings and so on). It returns to the previous MacFoody page, or to the parent page when the page was opened from a link.
- Catch-up menu syncs (4 a day) that run only when today's menu is still missing (for example after McMaster's site was down for the scheduled sync), and otherwise stop before contacting McMaster.

- Proof of retrieval: every sync records McMaster's own server timestamp, the HTTP status, the date printed on the official page, SHA-256 fingerprints of what was downloaded, and the sync job that ran. Pages show the exact date and time each dataset was retrieved with a link to compare against the official page, flag data older than 30 hours, and a new "Data sources & proof" page (`/data`) lists the evidence and recent syncs.

- Terms of Use, with a copyright-complaint process and a "copyright" report type for reviews.
- The terms version each account accepts is recorded at sign-in and included in the account data export.
- Third-party licence notices for every shipped package and font (`THIRD_PARTY_NOTICES.md`, linked in the footer); CI checks they're current and that licences are allowed.

### Changed

- The data-source note on the home, dish and locations pages is now one short line with a "Sources" link; the full proof stays on the Data sources page. The sync history keeps and shows only the last 2 days.
- The phone's status bar now matches the light/dark setting chosen in the app, not just the phone's own setting.
- The app now draws edge to edge on notched iPhones (`viewport-fit=cover`), fixing the blank strip under the tab bar in the home-screen app; content keeps clear of the notch and home indicator.
- Open/closed status is worked out in the browser from the visitor's own clock and the official weekly hours, so it updates every minute, rolls over at midnight, and keeps working if a sync is late. Places open past midnight now show as open after 12 am.
- Sign-in is Google only; email magic-link sign-in is removed. Apple sign-in is planned.
- New accounts get a random public username instead of one built from the email address; existing unchanged ones are replaced.
- Personalised recommendations send preferences in the request body instead of the URL, so they don't appear in request logs.
- Privacy policy covers both changes and the copyright-complaint records.
- Ingestion test fixtures are trimmed to headings and hours, with staff contact details and page copy removed.

### Fixed

- Garbled consent wording on the sign-in page.

## [0.4.0] - 2026-12-11

### Added

- Station and sub-menu hours: official schedules parsed daily from the Hospitality Services menu pages (Centro late night, weekend, brunch and theme nights; La Piazza and Bistro-2-Go breakfast; Bistro@MKR lunch and dinner). Location pages show a live "Times inside this location" card, dim dishes that aren't being served right now, and add a "Serving now" filter.
- Moderator-verified station hours (`data/station-hours-overrides.json`) for stations whose times aren't published, and a "station hours" report type.

## [0.3.0] - 2026-12-10

### Added

- "Where you should be" from the official residence budget planner: pick your plan (Traditional or Apartment-style, A–D) and the Tracker shows today's target TouchNet balance, how far ahead or behind you are, and the next weeks' targets.
- "Continue with Google" sign-in (needs a Google OAuth client configured in Supabase).
- Location pages: a sticky filter bar (search, diet chips, "My diet", meal period, sort, list/grid) and station chips that filter in place; long stations show 6 dishes with "Show all"; a back-to-top button.

### Changed

- The admin page is only reachable by moderators and admins (404 for everyone else, enforced in the proxy and the page) and its link is hidden from other users.
- Theme is a simple light/dark switch; it starts out matching the device.

## [0.2.0] - 2026-12-10

### Added

- Two-step Tracker setup based on the balance students see on TouchNet 360, a single "you can still spend today" number and one-tap "I spent $X" logging. The detailed dashboard moved behind "Details".
- Meal-plan price on every dish ("Meal plan $4.50"): what a residence plan takes from the TouchNet balance, tax-free, next to the Flex/card price plus HST.
- Plausibility check for official nutrition. Dishes whose published values can't be right for one serving are flagged and kept out of nutrition rankings and filters.

### Changed

- Maroon and gold colour scheme; cleaner light mode with card shadows; gold actions in dark mode.
- "Affordable picks" skip sides and add-ons under $3.

### Fixed

- Purchases logged in the same minute as a balance update were not deducted.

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
