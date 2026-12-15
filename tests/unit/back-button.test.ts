import { describe, expect, it } from "vitest";

import { isRootPath, parentOf } from "@/components/back-button";

describe("back button", () => {
  it("hides on the five main tabs only", () => {
    for (const p of ["/", "/locations", "/community", "/tracker", "/profile"]) expect(isRootPath(p)).toBe(true);
    for (const p of ["/food/123", "/locations/centro", "/search", "/settings", "/map"]) expect(isRootPath(p)).toBe(false);
  });

  it("falls back to the right parent page", () => {
    expect(parentOf("/food/123")).toBe("/");
    expect(parentOf("/search")).toBe("/");
    expect(parentOf("/locations/centro")).toBe("/locations");
    expect(parentOf("/map")).toBe("/locations");
    expect(parentOf("/review/new")).toBe("/community");
    expect(parentOf("/u/student_abc")).toBe("/community");
    expect(parentOf("/settings/diet")).toBe("/profile");
    expect(parentOf("/favourites")).toBe("/profile");
  });
});
