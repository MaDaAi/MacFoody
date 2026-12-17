import { describe, expect, it } from "vitest";

import { hasBlockedLanguage } from "@/lib/moderation";

describe("hasBlockedLanguage", () => {
  it.each([
    "this is fucking good",
    "f*ck this place",
    "sh1t food",
    "fuuuuuck",
    "b i t c h",
    "s.h.i.t",
    "what a damn mess",
    "pure crap",
    "wtf is this",
    "tastes like hell",
    "FUCK",
  ])("blocks %j", (text) => {
    expect(hasBlockedLanguage(text)).toBe(true);
  });

  it.each([
    "The chicken was cold and overpriced. Would not get again.",
    "Scunthorpe-style pasta",
    "Good assessment of the portion size",
    "Cocktail sauce on the side",
    "Hello! The shell pasta was great",
    "grape juice and a peach",
    "Worst burger I've had on campus, dry and bland. 1/5",
    "I had a b c and d",
    "",
  ])("allows %j", (text) => {
    expect(hasBlockedLanguage(text)).toBe(false);
  });

  it("treats empty values as clean", () => {
    expect(hasBlockedLanguage(null)).toBe(false);
    expect(hasBlockedLanguage(undefined)).toBe(false);
  });
});
