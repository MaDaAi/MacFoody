import { describe, expect, it } from "vitest";

import { TERMS_VERSION } from "@/lib/legal";
import { isTermsExempt, termsCookieValue } from "@/lib/terms-gate";

describe("terms gate", () => {
  it("ties the cookie to the user and the terms version", () => {
    expect(termsCookieValue("abc")).toBe(`abc:${TERMS_VERSION}`);
    expect(termsCookieValue("abc", "2027-01-01")).not.toBe(termsCookieValue("abc"));
    expect(termsCookieValue("abc")).not.toBe(termsCookieValue("xyz"));
  });

  it("lets people read the legal pages, accept, export or delete before accepting", () => {
    for (const path of ["/terms", "/terms/updated", "/privacy", "/guidelines", "/auth", "/auth/callback", "/api/terms", "/api/account/export", "/api/account/delete"]) {
      expect(isTermsExempt(path)).toBe(true);
    }
  });

  it("holds back everything else", () => {
    for (const path of ["/", "/community", "/profile", "/review/new", "/api/reviews", "/api/profile", "/api/termsx", "/termsx"]) {
      expect(isTermsExempt(path)).toBe(false);
    }
  });
});
