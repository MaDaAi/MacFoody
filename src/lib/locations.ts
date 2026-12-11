/**
 * Campus dining directory.
 *
 * Names, buildings and descriptions come from the official Hospitality
 * Services "Our Locations" page (verified December 2026). Hours come from the
 * synced data/hours.json, menus from data/menus/*.json.
 *
 * Coordinates are approximate building centroids used only to sort by
 * distance; they are labelled as approximate in the UI.
 */

export type MealPlanAcceptance = "basic_and_flex" | "flex_only" | "unknown";

export interface DiningLocation {
  slug: string;
  name: string;
  building: string;
  buildingCode: string;
  description: string;
  kind: "dining_hall" | "food_court" | "cafe" | "franchise" | "vending";
  /** Has station menus on the official MacNutrition site. */
  hasOfficialMenu: boolean;
  officialMenuName?: string;
  officialUrl: string;
  mealPlans: MealPlanAcceptance;
  approxLat: number;
  approxLng: number;
  offCampus?: boolean;
}

const OUR_LOCATIONS = "https://hospitality.mcmaster.ca/locations/our-locations/";

export const LOCATIONS: DiningLocation[] = [
  {
    slug: "centro",
    name: "Centro",
    building: "Commons Building",
    buildingCode: "CB",
    description: "The largest dining hall on campus, with market-style stations.",
    kind: "dining_hall",
    hasOfficialMenu: true,
    officialMenuName: "Centro",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/centrocommons-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.2643,
    approxLng: -79.9185,
  },
  {
    slug: "la-piazza",
    name: "La Piazza",
    building: "Student Centre",
    buildingCode: "MUSC",
    description: "Food court in the hub of the Student Centre.",
    kind: "food_court",
    hasOfficialMenu: true,
    officialMenuName: "La Piazza",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/la-piazza-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.2632,
    approxLng: -79.9177,
  },
  {
    slug: "bistro-mkr",
    name: "The Bistro @ MKR",
    building: "Mary E. Keyes Residence",
    buildingCode: "MKR",
    description: "Restaurant-style dining featuring multicultural cuisine.",
    kind: "dining_hall",
    hasOfficialMenu: true,
    officialMenuName: "The Bistro @ MKR",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/bistromkr-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.2627,
    approxLng: -79.9145,
  },
  {
    slug: "bistro-2-go",
    name: "Bistro-2-Go",
    building: "Mary E. Keyes Residence",
    buildingCode: "MKR",
    description: "Breakfast, grill, Second Cup, hot and cold grab-and-go, and convenience items.",
    kind: "cafe",
    hasOfficialMenu: true,
    officialMenuName: "Bistro 2 Go",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/bistro-2-go-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.2626,
    approxLng: -79.9147,
  },
  {
    slug: "lincoln-alexander-hall",
    name: "Lincoln Alexander Hall",
    building: "Lincoln Alexander Hall",
    buildingCode: "LAH",
    description: "Residence dining with rotating global stations.",
    kind: "dining_hall",
    hasOfficialMenu: true,
    officialMenuName: "Lincoln Alexander Hall",
    officialUrl: OUR_LOCATIONS,
    mealPlans: "basic_and_flex",
    approxLat: 43.262,
    approxLng: -79.924,
  },
  {
    slug: "iahs-cafe",
    name: "IAHS Café",
    building: "Institute for Applied Health Sciences",
    buildingCode: "IAHS",
    description: "Mini food court with made-to-order pasta, daily specials and Pizza Pizza.",
    kind: "food_court",
    hasOfficialMenu: true,
    officialMenuName: "IAHS Café",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/iahs-cafe-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.257,
    approxLng: -79.9145,
  },
  {
    slug: "cafe-one",
    name: "Café One",
    building: "Michael DeGroote Centre for Learning & Discovery",
    buildingCode: "MDCL",
    description: "Coffee, grab-and-go sandwiches, salads and snacks.",
    kind: "cafe",
    hasOfficialMenu: true,
    officialMenuName: "Café One",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/cafe-one-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.261,
    approxLng: -79.9165,
  },
  {
    slug: "reactor-cafe",
    name: "The Reactor Café",
    building: "Thode Library",
    buildingCode: "Thode",
    description: "Coffee, sandwiches and snacks.",
    kind: "cafe",
    hasOfficialMenu: true,
    officialMenuName: "Reactor Café and Lounge",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/the-reactor-cafe-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.2611,
    approxLng: -79.9223,
  },
  {
    slug: "ecobean",
    name: "Ecobean",
    building: "Health Sciences Centre",
    buildingCode: "HSC",
    description: "Hot and cold coffee drinks, fresh salads, sandwiches, wraps and bowls.",
    kind: "cafe",
    hasOfficialMenu: true,
    officialMenuName: "Eco Bean - MUMC",
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/ecobean-menu/",
    mealPlans: "basic_and_flex",
    approxLat: 43.2595,
    approxLng: -79.9178,
  },
  {
    slug: "e-cafe",
    name: "E-Café",
    building: "Engineering Technology Building",
    buildingCode: "ETB",
    description: "Booster Juice, grab-and-go sandwiches and snacks.",
    kind: "cafe",
    hasOfficialMenu: false,
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/e-cafe-menu/",
    mealPlans: "unknown",
    approxLat: 43.2584,
    approxLng: -79.92,
  },
  {
    slug: "caffeine-the-elements",
    name: "Caffeine The Elements",
    building: "Burke Science Building",
    buildingCode: "BSB",
    description: "Gourmet hot beverages and grab-and-go snacks.",
    kind: "cafe",
    hasOfficialMenu: false,
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/caffeine-the-elements-2/",
    mealPlans: "unknown",
    approxLat: 43.2621,
    approxLng: -79.9206,
  },
  {
    slug: "the-buttery",
    name: "The Buttery",
    building: "Alumni Memorial Hall",
    buildingCode: "AMH",
    description: "Historic campus eatery in Alumni Memorial Hall.",
    kind: "cafe",
    hasOfficialMenu: false,
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/the-buttery/",
    mealPlans: "unknown",
    approxLat: 43.264,
    approxLng: -79.9195,
  },
  {
    slug: "teriyaki-experience",
    name: "Teriyaki Experience",
    building: "Student Centre",
    buildingCode: "MUSC",
    description: "Japanese teppanyaki-style cooking.",
    kind: "franchise",
    hasOfficialMenu: false,
    officialUrl: "https://hospitality.mcmaster.ca/locations/our-locations/teriyaki-menu/",
    mealPlans: "unknown",
    approxLat: 43.2633,
    approxLng: -79.9176,
  },
  {
    slug: "chopped-leaf",
    name: "Chopped Leaf",
    building: "Peter George Centre for Living and Learning",
    buildingCode: "PGCLL",
    description: "Salads, bowls, wraps and soups.",
    kind: "franchise",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2617,
    approxLng: -79.9184,
  },
  {
    slug: "second-cup-pgcll",
    name: "Second Cup Café",
    building: "Peter George Centre for Living and Learning",
    buildingCode: "PGCLL",
    description: "Specialty coffee, hot and cold beverages, pastries and snacks.",
    kind: "franchise",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2618,
    approxLng: -79.9183,
  },
  {
    slug: "tim-hortons-musc",
    name: "Tim Hortons",
    building: "Student Centre",
    buildingCode: "MUSC",
    description: "Coffee, donuts, Timbits and baked goods.",
    kind: "franchise",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2631,
    approxLng: -79.9178,
  },
  {
    slug: "starbucks-musc",
    name: "Starbucks",
    building: "Student Centre",
    buildingCode: "MUSC",
    description: "Coffee and café items.",
    kind: "franchise",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2632,
    approxLng: -79.9179,
  },
  {
    slug: "booster-juice-musc",
    name: "Booster Juice",
    building: "Student Centre",
    buildingCode: "MUSC",
    description: "Fresh juice and smoothie bar.",
    kind: "franchise",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2633,
    approxLng: -79.9178,
  },
  {
    slug: "refuelling-station",
    name: "Refuelling Station",
    building: "David Braley Athletic Centre",
    buildingCode: "DBAC",
    description: "Booster Juice, coffee and grab-and-go items.",
    kind: "cafe",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2652,
    approxLng: -79.9172,
  },
  {
    slug: "fireball-cafe",
    name: "Fireball Café",
    building: "John Hodgins Engineering Building",
    buildingCode: "JHE",
    description: "Coffee, snacks and hot food vending. Open 24/7.",
    kind: "vending",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2592,
    approxLng: -79.9201,
  },
  {
    slug: "cafe-on-bay",
    name: "Café on Bay",
    building: "David Braley Health Sciences Centre (100 Main St W)",
    buildingCode: "DBHSC",
    description: "Downtown Hamilton café with artisan salads, sandwiches, coffee and pastries.",
    kind: "cafe",
    hasOfficialMenu: false,
    officialUrl: OUR_LOCATIONS,
    mealPlans: "unknown",
    approxLat: 43.2563,
    approxLng: -79.8726,
    offCampus: true,
  },
];

export const LOCATION_BY_SLUG = new Map(LOCATIONS.map((l) => [l.slug, l]));

export function getLocation(slug: string): DiningLocation | undefined {
  return LOCATION_BY_SLUG.get(slug);
}

/** Campus buildings a student can pick as "where I am" (approximate centroids). */
export const BUILDINGS: { code: string; name: string; lat: number; lng: number }[] = [
  { code: "MUSC", name: "Student Centre (MUSC)", lat: 43.2632, lng: -79.9177 },
  { code: "CB", name: "Commons Building", lat: 43.2643, lng: -79.9185 },
  { code: "MKR", name: "Mary E. Keyes Residence", lat: 43.2627, lng: -79.9145 },
  { code: "LAH", name: "Lincoln Alexander Hall", lat: 43.262, lng: -79.924 },
  { code: "PGCLL", name: "Peter George Centre (PGCLL)", lat: 43.2617, lng: -79.9184 },
  { code: "MDCL", name: "MDCL", lat: 43.261, lng: -79.9165 },
  { code: "HSC", name: "Health Sciences Centre", lat: 43.2595, lng: -79.9178 },
  { code: "IAHS", name: "IAHS", lat: 43.257, lng: -79.9145 },
  { code: "Thode", name: "Thode Library", lat: 43.2611, lng: -79.9223 },
  { code: "Mills", name: "Mills Library", lat: 43.263, lng: -79.9194 },
  { code: "BSB", name: "Burke Science Building", lat: 43.2621, lng: -79.9206 },
  { code: "ETB", name: "Engineering Technology Building", lat: 43.2584, lng: -79.92 },
  { code: "JHE", name: "John Hodgins Engineering", lat: 43.2592, lng: -79.9201 },
  { code: "HH", name: "Hamilton Hall", lat: 43.2629, lng: -79.9205 },
  { code: "TSH", name: "Togo Salmon Hall", lat: 43.2602, lng: -79.9187 },
  { code: "DBAC", name: "David Braley Athletic Centre", lat: 43.2652, lng: -79.9172 },
  { code: "AMH", name: "Alumni Memorial Hall", lat: 43.264, lng: -79.9195 },
];

/** Haversine distance in metres. */
export function distanceMetres(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Rough walking minutes (1.3 m/s, 1.25 detour factor). */
export function walkingMinutes(metres: number): number {
  return Math.max(1, Math.round((metres * 1.25) / 1.3 / 60));
}

export function directionsUrl(loc: DiningLocation): string {
  const q = encodeURIComponent(`${loc.building}, McMaster University, Hamilton ON`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}
