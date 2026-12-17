import { describe, expect, it } from "vitest";

import { judge } from "@/lib/photo-screen";

const base = { Drawing: 0, Hentai: 0, Neutral: 0, Porn: 0, Sexy: 0 };

describe("photo screen decision", () => {
  it("allows ordinary photos", () => {
    expect(judge({ ...base, Neutral: 0.97, Drawing: 0.03 }).ok).toBe(true);
    expect(judge({ ...base, Neutral: 0.5, Sexy: 0.4, Porn: 0.1 }).ok).toBe(true);
  });

  it("refuses explicit or sexual photos", () => {
    expect(judge({ ...base, Porn: 0.6, Neutral: 0.4 }).ok).toBe(false);
    expect(judge({ ...base, Porn: 0.3, Hentai: 0.25, Neutral: 0.45 }).ok).toBe(false);
    expect(judge({ ...base, Sexy: 0.8, Neutral: 0.2 }).ok).toBe(false);
  });
});
