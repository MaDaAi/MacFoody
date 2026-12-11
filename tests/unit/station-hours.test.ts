import { describe, expect, it } from "vitest";

import { formatDays, sectionMatches, sectionState, sectionsFor, type StationSection } from "@/lib/station-hours";
import { campusWeekday } from "@/lib/time";

const lateNight: StationSection = { name: "Late Night Favourites", days: [1, 2, 3, 4, 5], open: "20:00", close: "23:00", source: "official" };
const weekend: StationSection = { name: "Weekend Favourites", days: [0, 6], open: "12:00", close: null, source: "official" };
const breakfast: StationSection = { name: "Breakfast", days: [1, 2, 3, 4, 5], open: "08:00", close: "11:00", source: "official" };
const tazij: StationSection = { name: "Tazij", days: [1, 2, 3, 4, 5], open: "11:00", close: "19:00", source: "community", checkedOn: "2026-12-11" };

describe("station hours", () => {
  it("formats day sets", () => {
    expect(formatDays([1, 2, 3, 4, 5])).toBe("Mon–Fri");
    expect(formatDays([0, 6])).toBe("Weekends");
    expect(formatDays([1, 3])).toBe("Mon & Wed");
    expect(formatDays([0, 1, 2, 3, 4, 5, 6])).toBe("Every day");
    expect(formatDays([1, 2, 3, 4])).toBe("Mon–Thu");
  });

  it("knows when a section is serving", () => {
    expect(sectionState(lateNight, 3, 21 * 60).state).toBe("open");
    expect(sectionState(lateNight, 3, 12 * 60)).toEqual({ state: "later", label: "Starts at 8pm" });
    expect(sectionState(lateNight, 3, 23 * 60 + 30).state).toBe("closed");
    expect(sectionState(lateNight, 6, 21 * 60).label).toBe("Not today · Mon–Fri");
  });

  it("'until close' uses the location's closing time", () => {
    expect(sectionState(weekend, 6, 21 * 60, "22:00").state).toBe("open");
    expect(sectionState(weekend, 6, 22 * 60 + 5, "22:00").state).toBe("closed");
    expect(sectionState(weekend, 0, 13 * 60, null).label).toBe("Serving until close");
  });

  it("matches stations and courses by name, tolerating case and spelling", () => {
    expect(sectionMatches(tazij, ["Tazij"])).toBe(true);
    expect(sectionMatches({ ...tazij, name: "STEELTOWN GRILLE" }, ["Steeltown Grill"])).toBe(true);
    expect(sectionMatches(breakfast, ["Global Delights", "Breakfast"])).toBe(true);
    expect(sectionMatches(breakfast, ["Hammertown", "Lunch"])).toBe(false);
    expect(sectionsFor([lateNight, weekend, breakfast, tazij], ["Tazij", "All Day"])).toEqual([tazij]);
  });

  it("reads the campus weekday in Toronto time", () => {
    // 2026-12-12 03:30 UTC is still Friday Dec 11 in Toronto.
    expect(campusWeekday(new Date("2026-12-12T03:30:00Z"))).toBe(5);
  });
});
