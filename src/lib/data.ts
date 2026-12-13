import "server-only";

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";

import { buildMenuItems } from "./menu-model";
import type { StationSection } from "./station-hours";
import type { DayHours, IngestionRun, MenuItem, RawFood, RawOffering } from "./types";
import { campusToday } from "./time";

const DATA_DIR = path.join(process.cwd(), "data");

/** Proof that a menu file is a real pull from the official site (written by the ingestion job). */
export interface MenuRetrieval {
  fetchedAt: string;
  sourceUrl: string;
  finalUrl: string | null;
  httpStatus: number | null;
  /** The source server's own clock (HTTP Date header) when it answered. */
  serverDate: string | null;
  pageBytes: number | null;
  pageSha256: string | null;
  /** The menu date printed on the official page itself. */
  sourceMenuDate: string | null;
  stationReports: number;
  stationReportsSha256: string | null;
  labelsFetched: number;
  runUrl: string | null;
}

/** Evidence for a single HTTP response (hours feed, station pages). */
export interface ResponseEvidence {
  url: string;
  status: number;
  serverDate: string | null;
  bytes: number;
  sha256: string;
  runUrl?: string | null;
}

interface MenuDoc {
  date: string;
  fetchedAt: string;
  sourceUrl: string;
  retrieval?: MenuRetrieval;
  offerings: RawOffering[];
}

interface FoodsDoc {
  updatedAt?: string;
  foods: Record<string, RawFood>;
}

interface HoursDoc {
  fetchedAt: string;
  sourceUrl: string;
  retrieval?: ResponseEvidence | null;
  locations: Record<string, { officialName: string; days: Record<string, DayHours> }>;
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return null;
  }
}

export const getFoods = cache(async (): Promise<FoodsDoc> => {
  return (await readJson<FoodsDoc>("foods.json")) ?? { foods: {} };
});

export const getAvailableDates = cache(async (): Promise<string[]> => {
  try {
    const files = await readdir(path.join(DATA_DIR, "menus"));
    return files
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .map((f) => f.slice(0, 10))
      .sort();
  } catch {
    return [];
  }
});

const getMenuDoc = cache(async (date: string): Promise<MenuDoc | null> => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return readJson<MenuDoc>(`menus/${date}.json`);
});

export interface MenuDay {
  date: string;
  /** The date that was requested; differs from `date` when falling back. */
  requested: string;
  isFallback: boolean;
  fetchedAt: string | null;
  sourceUrl: string | null;
  /** Missing for files written before 2026-12-13, when proof-of-retrieval recording started. */
  retrieval: MenuRetrieval | null;
  items: MenuItem[];
}

/**
 * Items for a date. When today's file is missing (e.g. the sync failed), the
 * most recent earlier dataset is returned and flagged so the UI can warn that
 * it may be outdated.
 */
export const getMenuDay = cache(async (date: string = campusToday()): Promise<MenuDay> => {
  const [doc, foods] = await Promise.all([getMenuDoc(date), getFoods()]);
  if (doc) {
    return {
      date,
      requested: date,
      isFallback: false,
      fetchedAt: doc.fetchedAt,
      sourceUrl: doc.sourceUrl,
      retrieval: doc.retrieval ?? null,
      items: buildMenuItems(doc.offerings, foods.foods),
    };
  }
  const dates = await getAvailableDates();
  const earlier = dates.filter((d) => d < date).at(-1);
  if (earlier) {
    const fb = await getMenuDoc(earlier);
    if (fb) {
      return {
        date: earlier,
        requested: date,
        isFallback: true,
        fetchedAt: fb.fetchedAt,
        sourceUrl: fb.sourceUrl,
        retrieval: fb.retrieval ?? null,
        items: buildMenuItems(fb.offerings, foods.foods),
      };
    }
  }
  return { date, requested: date, isFallback: true, fetchedAt: null, sourceUrl: null, retrieval: null, items: [] };
});

/** Look up a food: today's offering if available, else the catalogue record. */
export const getFoodItem = cache(
  async (id: string): Promise<{ item: MenuItem | null; food: RawFood | null; scheduled: string[] }> => {
    const [foods, dates] = await Promise.all([getFoods(), getAvailableDates()]);
    const food = foods.foods[id] ?? null;
    const today = campusToday();
    const scheduled: string[] = [];
    let item: MenuItem | null = null;
    let latestPast: MenuItem | null = null;
    for (const d of dates) {
      const day = await getMenuDay(d);
      const found = day.items.find((i) => i.id === id);
      if (!found) continue;
      if (d >= today) {
        scheduled.push(d);
        if (!item) item = found;
      } else {
        latestPast = found;
      }
    }
    return { item: item ?? latestPast, food, scheduled };
  },
);

export const getHours = cache(async (): Promise<HoursDoc | null> => readJson<HoursDoc>("hours.json"));

export async function getDayHours(slug: string, date = campusToday()): Promise<DayHours | undefined> {
  const hours = await getHours();
  return hours?.locations[slug]?.days[date];
}

export const getIngestionRuns = cache(async (): Promise<IngestionRun[]> => {
  return (await readJson<{ runs: IngestionRun[] }>("ingestion-runs.json"))?.runs ?? [];
});

export interface StationHoursDoc {
  fetchedAt: string;
  runUrl?: string | null;
  locations: Record<string, { sourceUrl: string; retrieval?: ResponseEvidence; sections: Omit<StationSection, "source">[] }>;
}

export const getStationHoursDoc = cache(async (): Promise<StationHoursDoc | null> => readJson<StationHoursDoc>("station-hours.json"));

interface OverridesDoc {
  entries: (Omit<StationSection, "source" | "name"> & { location: string; station: string })[];
}

/** Official sub-menu schedules plus moderator-verified station hours. */
export const getStationSections = cache(async (slug: string): Promise<StationSection[]> => {
  const [official, overrides] = await Promise.all([
    getStationHoursDoc(),
    readJson<OverridesDoc>("station-hours-overrides.json"),
  ]);
  const loc = official?.locations[slug];
  const out: StationSection[] = (loc?.sections ?? []).map((s) => ({ ...s, source: "official", sourceUrl: loc?.sourceUrl }));
  for (const e of overrides?.entries ?? []) {
    if (e.location !== slug) continue;
    out.push({ name: e.station, days: e.days, open: e.open, close: e.close, source: "community", checkedOn: e.checkedOn, note: e.note });
  }
  return out;
});
