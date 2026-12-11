# Data sources and verification

Everything below was checked against the live sources on **2026-12-10**. Re-verify when a sync starts failing or a new academic year begins.

## 1. MacNutrition menu report (menus, prices, nutrition, labels)

| | |
| --- | --- |
| Page | `https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today` |
| Dated page | `.../GetDate?dt=YYYYMMDD` (dates listed in the page's date menu, today + 6 days) |
| Station report | `POST .../GetReport/{menuGuid}` with form body `allergens=&tags=` → HTML table |
| Item label | `POST .../GetLabel/{menuGuid}/{lineGuid}` with the same body → nutrition label HTML |
| Filtered report | `POST .../FilterReport/{menuGuid}` with `allergens=Milk,...&tags=Vegan,...` |
| robots.txt | none (404) |
| Auth / CAPTCHA | none; all endpoints are what the public page itself calls |

### How the structure was discovered

The landing page is ASP.NET MVC + DevExpress. Locations and their station menus are rendered in a navigation bar (`#navUnits`): each location is a group, each station an item. The item GUIDs are not in the HTML; they live in a base64 DevExpress state blob (`'navUnits' ... 'itemsInfo':'...'`). The parser decodes the blob, finds every `0x02 0x24 <36-char GUID> 0x02 <varint length> <name>` entry, and zips them in order with the rendered hierarchy, **failing loudly** if the counts or names differ (`SourceStructureError`).

### What the report contains

Per item: name, serving unit, price (CAD), calories, fat, saturated fat, cholesterol, sodium, carbohydrate, total fibre, sugars, protein, vitamin C, calcium, iron. Items are grouped by "course" (Breakfast, Lunch, All Day, …). Values are **per serving**. Trans fat is not published.

The label adds: ingredients, allergens (comma list, or `None`), and tags (`Vegetarian`, `Vegan`, `Halal`, `Gluten Free`, plus occasional extras such as `Sustainable`).

### Verification performed

The proof-of-concept synced Centro only and compared against the live site. Example, *Centro Plant Based Breakfast Burrito* (Steeltown Grill): $8.79, 773 kcal, 38.82 g fat, 1,161 mg sodium, 24.9 g protein, allergens Gluten/Soy/Wheat, tags Vegetarian/Vegan. These match the official report and label exactly. The full sync then covered 9 locations, 47 station menus, 1,489 offerings and 1,446 labels with 0 errors.

### Known limitations (important)

- **Future dates are not distinct.** The dated pages list the same station GUIDs as today, and the site's own JavaScript calls `GetReport/{guid}` with no date, with no cookie or session involved. Requesting a station after opening a future date returns byte-identical HTML to today's. So the source does not currently expose real future menus. MacFoody syncs **today only** (`--allow-future` exists for when this changes).
- **Scheduled ≠ in stock.** The report is a menu plan, not live inventory.
- **Allergen disclaimer.** The official page says: "Please speak to a Hospitality Manager for the most up-to-date allergen information." MacFoody repeats this wherever allergens appear.
- **`0.00` prices** are treated as "no price published", not free.
- **Implausible nutrition.** A few items publish batch-sized values (e.g. a $9.99 taco listed at 30,721 kcal and 2,222 g protein, or 292 g protein in a 640 kcal dish). MacFoody shows the official numbers with a warning but flags them (`nutritionSuspect`) when macros imply far more energy than the listed calories or a single serving exceeds 5,000 kcal / 250 g protein, and keeps them out of nutrition filters and rankings.
- **Kosher** is not published by the source, so MacFoody cannot offer an official Kosher filter.
- Some outlets (franchises, E-Café, Caffeine The Elements, The Buttery, …) do not publish nutrition menus here.

### Load and politeness

One request at a time, at least 0.75 s apart, 4 retries with exponential backoff on network errors, 429 and 5xx (4xx are not retried). Labels are cached for 14 days, so a normal daily run is ~50 requests plus labels for newly seen dishes. A first-ever run is ~1,500 requests (~20 minutes). Tests use saved fixtures and never call the live site.

## 2. Operating hours

| | |
| --- | --- |
| Page | `https://hospitality.mcmaster.ca/maceats/open-now/` |
| Feed used by that page | `https://hospitality-mcmaster.libcal.com/widget/hours/grid?iid=4258&format=json&weeks=2&systemTime=0` |

Returns 23 outlets with per-day status (`open`, `closed`, `24hours`) and time ranges like `7:30am`–`3pm` (split service is supported). Times are converted to 24-hour `HH:MM` in America/Toronto and stored in `data/hours.json`.

## 2b. Station and sub-menu hours

The LibCal feed only has whole-location hours. Several locations run stations or menus on their own schedule, which the official menu pages (`https://hospitality.mcmaster.ca/locations/our-locations/<location>-menu/`) list under each section heading, e.g. Centro "Late Night Favourites — Monday - Friday | 8:00 pm - 11:00 pm", "Weekend Favourites — Saturday - Sunday | 12:00 pm - Close", "Smash House Burgers — Only available Mondays & Wednesday | 8:00 pm - 10:00 pm", La Piazza "Breakfast — Monday - Friday | 8:00 am - 11:00 am", Bistro@MKR "Lunch: Monday - Friday ... | Dinner: Sunday - Thursday ...". `station_hours.py` parses these into `data/station-hours.json` (12 sections as of 2026-12-11). Whole-location lines such as "Friday: 11:00 am - 6:00 pm" are skipped because LibCal is the source for those.

Some stations close earlier than their location (students report this for Tazij at La Piazza), but **no official page or feed publishes those times**. MacFoody doesn't guess them. Students can report station hours from a location page ("A station opens or closes at different times"); a moderator checks the report (a posted sign or confirmation from staff) and adds it to `data/station-hours-overrides.json`:

```json
{ "location": "la-piazza", "station": "Tazij", "days": [1, 2, 3, 4, 5], "open": "11:00", "close": "19:00", "checkedOn": "2026-12-11", "note": "Posted sign at the station" }
```

These appear on the site labelled "student-verified" with the date they were checked.

## 3. Locations directory

From `https://hospitality.mcmaster.ca/locations/our-locations/`: names, buildings, descriptions and official menu page links, hard-coded in `src/lib/locations.ts`. Building coordinates are **approximate** and used only for "near me" sorting; the UI says so.

## 4. Meal-plan policy (Residence Meal Plans 2026–2027)

Source: `https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/`. Encoded as a versioned object in `src/lib/policies.ts` (`mcmaster-residence-2026-27-v1`).

Verified facts:

- Each purchase at a Hospitality Services location takes **50% of the price from Basic and 50% from Overhead**.
- Overhead (50% of the BASIC account) is non-refundable, non-prorated and **does not carry forward** past the Winter term.
- Basic is tax-exempt, carries forward, and expires at the end of enrolment; refundable only pro-rated on withdrawal from residence ($50 fee).
- Fixed cost per plan: **$235** ($50 admin + $185 capital improvement).
- Plans (BASIC account / total / 4-month total): Trad A $7,045 / $7,280 / $3,640, Trad B $7,275 / $7,510 / $3,755, Trad C $7,505 / $7,740 / $3,870, Trad D $7,725 / $7,960 / $3,980, Apt A $4,355 / $4,590 / $2,295, Apt B $4,595 / $4,830 / $2,415, Apt C $4,835 / $5,070 / $2,535, Apt D $5,075 / $5,310 / $2,655.
- The official budget planner ([residence meal plans page](https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/residence-meal-plans/)) lists a target balance for the end of every week. It is a straight line from 50% of the BASIC account on Aug 23, 2026 to $0 on April 18, 2027: 238 days, exactly 34 weeks. `plannerTargetCents()` computes `start × daysLeft / 238`, which reproduces **267 of the 272** published values to the cent. The other five are typos on the page (Trad D week 5 shows $3,067.28, copied from week 7; Trad D week 26 $902.82 vs $908.82; Trad A week 30 $414.17 vs $414.41; Apt B week 4 $2,207.21 vs $2,027.21; Apt D week 20 $1,044.44 vs $1,044.85). The rows labelled "Feb 1st" and "Mar 1st" are really Jan 31 and Feb 28.
- Traditional plans are available in every residence; Apartment-style plans only in Bates, Mary E. Keyes and select Lincoln Alexander Hall rooms. Students who don't choose get the C plan of their group. The 4-month co-op/exchange plans have no published planner, so the Tracker uses the student's own balance and dates for them.
- Flex: off-campus partners, vending, printing, Campus Store, confectionery; fully refundable; no tax savings.
- Top-ups: tax-exempt, carried forward or refundable on written request.

What students see: the official page says Overhead is a bucket students "never see or spend directly", and the planner's starting balance is half the BASIC account. So the balance on TouchNet 360 is the Basic half, and each purchase takes half the menu price from it. MacFoody's tracker asks for that TouchNet number and shows every dish's meal-plan charge (half the price, tax-free). Tax exemption applies to the Basic portion of residence meal plans (most residence students are first-years, but it isn't a first-year rule).

Not stated by the source, so flagged in the UI as unverified:

- Whether top-up funds are also split with Overhead (MacFoody deducts 1:1).
- Which account pays the odd cent of an odd-cent price (MacFoody charges Basic).
- What happens when Overhead runs out before Basic (MacFoody charges the remainder to Basic).
- Commuter / Mac Express plan terms (separate application form).

### MacCard integration

There is no public API. The MacCard account site requires MacID sign-in. MacFoody **does not** collect MacID credentials, cookies or automate access to student accounts. Balances are entered by the user and can be reconciled manually; transaction CSVs exported from MacFoody itself can be re-imported.

## 5. Campus food support resources (shown when budgets are very low)

Verified reachable on 2026-12-10:

- MSU Food Collective Centre: https://msumcmaster.ca/service/fcc/
- Office of the Registrar, Emergency financial support: https://registrar.mcmaster.ca/financial-support/emergency-financial-support/
- Student Wellness Centre: https://wellness.mcmaster.ca/
