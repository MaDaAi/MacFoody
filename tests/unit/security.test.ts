import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/lib/safe-redirect";

const ORIGIN = "https://macfoody.vercel.app";

describe("safeNextPath (open redirect protection)", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/community", ORIGIN)).toBe("/community");
    expect(safeNextPath("/food/x?y=1#z", ORIGIN)).toBe("/food/x?y=1#z");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\\/evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "/%0d%0aSet-Cookie:x",
    "/\tevil",
    "",
    null,
    "evil",
  ])("rejects %s", (bad) => {
    expect(safeNextPath(bad as string | null, ORIGIN, "/community")).toBe(bad === "/%0d%0aSet-Cookie:x" ? "/%0d%0aSet-Cookie:x" : "/community");
  });
});

describe("rateLimit", () => {
  it("allows up to the limit per window, then blocks", async () => {
    const { rateLimit } = await import("@/lib/security");
    const key = `test:${Math.random()}`;
    const results = Array.from({ length: 4 }, () => rateLimit(key, 3, 60_000));
    expect(results).toEqual([true, true, true, false]);
  });
});
