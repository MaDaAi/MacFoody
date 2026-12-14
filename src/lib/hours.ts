import type { DayHours } from "./types";
import { addDays, campusMinutes, campusToday, formatHHMM, hhmmToMinutes } from "./time";

export type OpenState =
  | { state: "open"; closesAt: string; label: string }
  | { state: "closed"; opensAt?: string; label: string }
  | { state: "unknown"; label: string };

/** Pure open/closed computation for one day's official hours. */
export function openStateAt(day: DayHours | undefined, minutes: number): OpenState {
  if (!day) return { state: "unknown", label: "Hours unavailable" };
  if (day.status === "closed") return { state: "closed", label: "Closed today" };
  if (!day.ranges.length) return { state: "unknown", label: day.text ?? "Hours unavailable" };
  for (const r of day.ranges) {
    const open = hhmmToMinutes(r.open);
    let close = hhmmToMinutes(r.close);
    if (close <= open) close += 24 * 60; // past midnight
    if (minutes >= open && minutes < close) {
      return { state: "open", closesAt: r.close, label: r.close === "24:00" && r.open === "00:00" ? "Open 24 hours" : `Open until ${formatHHMM(r.close)}` };
    }
  }
  const next = day.ranges.find((r) => hhmmToMinutes(r.open) > minutes);
  if (next) return { state: "closed", opensAt: next.open, label: `Opens at ${formatHHMM(next.open)}` };
  return { state: "closed", label: "Closed for the day" };
}

export function openStateNow(day: DayHours | undefined, now = new Date()): OpenState {
  return openStateAt(day, campusMinutes(now));
}

/** Official hours keyed by campus date (YYYY-MM-DD). */
export type HoursByDate = Record<string, DayHours>;

/**
 * Open state for the given moment, worked out from the clock alone: the campus date is
 * taken from `now` (not from when the page was built or the data synced), and a range
 * that started yesterday and runs past midnight still counts as open.
 */
export function openStateOn(days: HoursByDate | undefined, now = new Date()): OpenState {
  const today = campusToday(now);
  const minutes = campusMinutes(now);
  const yesterday = days?.[addDays(today, -1)];
  if (yesterday?.status !== "closed") {
    for (const r of yesterday?.ranges ?? []) {
      const close = hhmmToMinutes(r.close);
      if (close < hhmmToMinutes(r.open) && minutes < close) {
        return { state: "open", closesAt: r.close, label: `Open until ${formatHHMM(r.close)}` };
      }
    }
  }
  return openStateAt(days?.[today], minutes);
}

/** The few days around `today` a page needs to stay right after midnight. */
export function hoursAround(days: HoursByDate | undefined, today: string): HoursByDate {
  const out: HoursByDate = {};
  for (let i = -1; i <= 2; i++) {
    const d = addDays(today, i);
    if (days?.[d]) out[d] = days[d];
  }
  return out;
}

export function formatRanges(day: DayHours | undefined): string {
  if (!day) return "Unavailable";
  if (day.status === "closed") return "Closed";
  if (!day.ranges.length) return day.text ?? "Unavailable";
  return day.ranges.map((r) => `${formatHHMM(r.open)} – ${formatHHMM(r.close)}`).join(", ");
}
