import type { DayHours } from "./types";
import { campusMinutes, formatHHMM, hhmmToMinutes } from "./time";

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

export function formatRanges(day: DayHours | undefined): string {
  if (!day) return "Unavailable";
  if (day.status === "closed") return "Closed";
  if (!day.ranges.length) return day.text ?? "Unavailable";
  return day.ranges.map((r) => `${formatHHMM(r.open)} – ${formatHHMM(r.close)}`).join(", ");
}
