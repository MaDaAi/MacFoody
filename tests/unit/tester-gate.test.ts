import { describe, expect, it } from "vitest";

import { isGateOn, isInvited, isPublicPath, parseTesterEmails } from "@/lib/tester-gate";

describe("tester gate", () => {
  it("parses a comma, space or semicolon separated list, case-insensitively", () => {
    const list = parseTesterEmails(" A@Example.com, b@example.com;c@example.com\nnot-an-email ");
    expect([...list]).toEqual(["a@example.com", "b@example.com", "c@example.com"]);
    expect(isInvited("B@EXAMPLE.COM", list)).toBe(true);
    expect(isInvited("d@example.com", list)).toBe(false);
    expect(isInvited(null, list)).toBe(false);
  });

  it("is off when the list is empty", () => {
    expect(isGateOn(parseTesterEmails(""))).toBe(false);
    expect(isGateOn(parseTesterEmails(undefined))).toBe(false);
    expect(isGateOn(parseTesterEmails("x@example.com"))).toBe(true);
  });

  it("keeps sign-in, legal pages and static files open", () => {
    for (const p of ["/auth", "/auth/callback", "/privacy", "/terms", "/guidelines", "/about", "/api/health", "/manifest.webmanifest", "/sw.js", "/pwa-icon/192", "/.well-known/security.txt"]) {
      expect(isPublicPath(p), p).toBe(true);
    }
  });

  it("covers every other page and API route", () => {
    for (const p of ["/", "/search", "/locations/centro", "/food/1", "/tracker", "/api/items", "/api/recommend", "/authx", "/privacy-x", "/admin"]) {
      expect(isPublicPath(p), p).toBe(false);
    }
  });
});
