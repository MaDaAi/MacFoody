/** Time helpers pinned to McMaster's timezone. */

export const CAMPUS_TZ = "America/Toronto";

/** YYYY-MM-DD for "now" in America/Toronto. */
export function campusToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMPUS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Minutes since midnight in America/Toronto. */
export function campusMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMPUS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function formatHHMM(hhmm: string): string {
  const mins = hhmmToMinutes(hhmm);
  if (mins === 24 * 60) return "midnight";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")}${suffix}` : `${h12}${suffix}`;
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDateLabel(isoDate: string, today = campusToday()): string {
  if (isoDate === today) return "Today";
  if (isoDate === addDays(today, 1)) return "Tomorrow";
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-CA", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function relativeTime(iso: string, now = new Date()): string {
  const diff = (now.getTime() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  const days = Math.floor(diff / 86400);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** The America/Toronto calendar date of an ISO timestamp. */
export function campusDateOf(iso: string): string {
  return campusToday(new Date(iso));
}

/** ISO timestamp `days` days before now. */
export function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 864e5).toISOString();
}

/** True when `iso` is missing or older than `hours`. */
export function isOlderThan(iso: string | null | undefined, hours: number): boolean {
  return !iso || Date.now() - new Date(iso).getTime() > hours * 3600 * 1000;
}

/** Day of week in America/Toronto (0 = Sunday). */
export function campusWeekday(now: Date = new Date()): number {
  const name = new Intl.DateTimeFormat("en-CA", { timeZone: CAMPUS_TZ, weekday: "short" }).format(now);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
}

/** Absolute campus time for a timestamp, e.g. "Sat, Dec 13, 2026, 1:21 a.m. EST". */
/** Short campus time for compact labels, e.g. "Mon 5:19 p.m.". */
export function formatCampusShort(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CAMPUS_TZ, weekday: "short", hour: "numeric", minute: "2-digit" })
    .format(new Date(iso))
    .replace(",", "");
}

export function formatCampusDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMPUS_TZ,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}
