import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { BLOCKED_LANGUAGE_MESSAGE, LINK_OR_CONTACT_MESSAGE, hasBlockedLanguage, hasLinkOrContact, publicTextProblem } from "@/lib/moderation";

describe("hasBlockedLanguage", () => {
  it.each([
    "this is fucking good",
    "f*ck this place",
    "sh1t food",
    "fuuuuuck",
    "b i t c h",
    "s.h.i.t",
    "s-h-i-t",
    "what a damn mess",
    "pure crap",
    "wtf is this",
    "tastes like hell",
    "FUCK",
    "ｆｕｃｋ",
    "fυck",
    "fцck",
    "a$$hole",
    "phuck this",
    "the cook is a dumbass",
    "jackass",
    "f\u00ADuck", // soft hyphen
    "fu\u200Bck", // zero-width space
    "fu\u200Dck", // zero-width joiner
    "f\u0301u\u0301c\u0301k\u0301", // combining accents
    "fück",
    "kys",
    "just kill yourself",
    "kill urself",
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
    "Shiitake mushroom stir fry",
    "Shitake noodles were great",
    "Lots of cumin in the chili",
    "Classic sushi, passionfruit tea and a crème brûlée",
    "The bass and grass-fed beef",
    "",
  ])("allows %j", (text) => {
    expect(hasBlockedLanguage(text)).toBe(false);
  });

  it("treats empty values as clean", () => {
    expect(hasBlockedLanguage(null)).toBe(false);
    expect(hasBlockedLanguage(undefined)).toBe(false);
  });

  it("never flags real dish names, descriptions or ingredients from the menu data", () => {
    const { foods } = JSON.parse(readFileSync("data/foods.json", "utf8")) as { foods: Record<string, { name: string; label?: { ingredients?: string | null } }> };
    const flagged = Object.values(foods)
      .flatMap((f) => [f.name, f.label?.ingredients ?? ""])
      .filter((t) => hasBlockedLanguage(t) || hasLinkOrContact(t));
    expect(flagged).toEqual([]);
  });
});

describe("hasLinkOrContact", () => {
  it.each([
    "check out https://example.com",
    "http://bit.ly/abc",
    "go to www.example.org",
    "cheapfood.ca has better deals",
    "visit evil (dot) com",
    "visit evil[dot]xyz",
    "discord.gg/abcdef",
    "email me at someone@example.com",
    "someone (at) gmail (dot) com",
    "text me 905-555-0123",
    "call (905) 555 0123",
    "9055550123",
    "+44 20 7946 0958",
  ])("blocks %j", (text) => {
    expect(hasLinkOrContact(text)).toBe(true);
  });

  it.each([
    "Went to the caf. Me and my friend loved it",
    "It cost $12.99 and was 650 calories",
    "Rated 4.5 out of 5",
    "Open 7 a.m. to 11 p.m., e.g. on weekends",
    "Lunch @ Centro was great",
    "Got there at 11:30, line was 20 minutes",
    "Year 2026, room 1280",
    "",
  ])("allows %j", (text) => {
    expect(hasLinkOrContact(text)).toBe(false);
  });
});

describe("publicTextProblem", () => {
  it("names the first problem, or null when the text is fine", () => {
    expect(publicTextProblem("shit")).toBe(BLOCKED_LANGUAGE_MESSAGE);
    expect(publicTextProblem("see example.com")).toBe(LINK_OR_CONTACT_MESSAGE);
    expect(publicTextProblem("Great poutine, a bit salty")).toBeNull();
    expect(publicTextProblem(null)).toBeNull();
  });
});
