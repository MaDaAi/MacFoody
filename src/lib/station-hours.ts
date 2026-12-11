/**
 * Hours for stations and sub-menus inside a location (e.g. Centro's Late
 * Night Favourites, La Piazza breakfast). Official sections come from the
 * Hospitality Services menu pages; community entries are moderator-verified.
 */
import { formatHHMM, hhmmToMinutes } from "./time";

export interface StationSection {
  name: string;
  /** 0 = Sunday ... 6 = Saturday */
  days: number[];
  open: string;
  /** null = until the location closes */
  close: string | null;
  source: "official" | "community";
  sourceUrl?: string;
  checkedOn?: string;
  note?: string;
}

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatDays(days: number[]): string {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 7) return "Every day";
  if (d.join() === "0,6") return "Weekends";
  if (d.join() === "1,2,3,4,5") return "Mon–Fri";
  // Contiguous run (Mon..Thu etc.)
  const contiguous = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (contiguous && d.length > 2) return `${DAY_SHORT[d[0]]}–${DAY_SHORT[d[d.length - 1]]}`;
  if (d.join() === "0,1,2,3,4") return "Sun–Thu";
  return d.map((x) => DAY_SHORT[x]).join(" & ");
}

export function formatSection(s: StationSection): string {
  return `${formatDays(s.days)} · ${formatHHMM(s.open)}–${s.close ? formatHHMM(s.close) : "close"}`;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(the|station|menu|@)\b/g, " ")
    .replace(/[^a-z]+/g, "")
    .replace(/e$/, "");

/** Does a section apply to a station name or a course name? */
export function sectionMatches(section: StationSection, names: string[]): boolean {
  const s = norm(section.name);
  if (s.length < 4) return false;
  return names.some((n) => {
    const x = norm(n);
    return x.length >= 4 && (x === s || x.includes(s) || s.includes(x));
  });
}

export type SectionState =
  | { state: "open"; label: string }
  | { state: "later"; label: string }
  | { state: "closed"; label: string };

/** Is the section serving at this weekday/minute? `locationCloses` fills in "until close". */
export function sectionState(section: StationSection, weekday: number, minutes: number, locationCloses?: string | null): SectionState {
  const today = section.days.includes(weekday);
  const open = hhmmToMinutes(section.open);
  const closeStr = section.close ?? locationCloses ?? null;
  let close = closeStr ? hhmmToMinutes(closeStr) : 24 * 60;
  if (close <= open) close += 24 * 60;
  if (!today) {
    return { state: "closed", label: `Not today · ${formatDays(section.days)}` };
  }
  if (minutes >= open && minutes < close) {
    return { state: "open", label: section.close ? `Serving until ${formatHHMM(section.close)}` : "Serving until close" };
  }
  if (minutes < open) return { state: "later", label: `Starts at ${formatHHMM(section.open)}` };
  return { state: "closed", label: "Done for today" };
}

/** Sections relevant to a dish (by station or course), with the most restrictive first. */
export function sectionsFor(sections: StationSection[], names: string[]): StationSection[] {
  return sections.filter((s) => sectionMatches(s, names));
}
