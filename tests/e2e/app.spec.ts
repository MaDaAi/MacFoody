import { expect, test } from "@playwright/test";

test.describe("explore", () => {
  test("homepage shows today's menu summary and navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Eat smarter at Mac.");
    await expect(page.getByText(/dishes across \d+ dining locations/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Tracker" }).first()).toBeAttached();
    await expect(page.getByText("not affiliated with McMaster University", { exact: false }).first()).toBeVisible();
  });

  test("skip link and single h1 for accessibility", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  });
});

test.describe("search", () => {
  test("natural-language query is parsed into filters", async ({ page }) => {
    await page.goto("/search?q=" + encodeURIComponent("halal meals under $12"));
    await expect(page.getByText("costs at most $12.00")).toBeVisible();
    await expect(page.getByText("officially Halal").first()).toBeVisible();
    const prices = await page.locator("main article span.font-display").allTextContents();
    for (const p of prices.filter((t) => t.startsWith("$"))) expect(Number(p.replace(/[$,]/g, ""))).toBeLessThanOrEqual(12);
  });

  test("strict allergen mode shows the warning notice", async ({ page }) => {
    await page.goto("/search?no=milk&strict=1");
    await expect(page.getByText("Strict allergen mode is on")).toBeVisible();
  });
});

test.describe("food page", () => {
  test("shows price, nutrition, allergen disclaimer and source", async ({ page }) => {
    await page.goto("/search?sort=price_desc");
    await page.locator("main article h3 a").first().click();
    await expect(page).toHaveURL(/\/food\//);
    await expect(page.getByRole("heading", { name: "Nutrition" })).toBeVisible();
    await expect(page.getByText(/Hospitality Services manager/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /View official menu/ })).toHaveAttribute("href", /macnutrition\.mcmaster\.ca/);
  });
});

test.describe("tracker", () => {
  test("set up a residence plan and log a purchase from a dish page", async ({ page }) => {
    await page.goto("/tracker");
    await page.getByLabel("Basic balance").fill("1000");
    await page.getByLabel("Overhead balance").fill("1000");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(page.getByText("Food value left")).toBeVisible();
    await expect(page.getByText("$2,000.00").first()).toBeVisible();

    await page.goto("/search?price_min=5&price_max=6&sort=price_asc");
    await page.locator("main article h3 a").first().click();
    const priceText = await page.getByText("Listed price").locator("..").locator("span.font-display").textContent();
    const cents = Math.round(Number(priceText!.replace(/[$,]/g, "")) * 100);
    await page.getByRole("button", { name: "Log", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Added to your diary and recorded the purchase.")).toBeVisible();

    await page.goto("/tracker");
    // Basic pays the odd cent, so food value = 2 × min(Basic, Overhead) after the split.
    const basic = 100000 - Math.ceil(cents / 2);
    const overhead = 100000 - Math.floor(cents / 2);
    const remaining = (overhead >= basic ? 2 * basic : basic + overhead) / 100;
    await expect(page.getByText(`$${remaining.toLocaleString("en-CA", { minimumFractionDigits: 2 })}`).first()).toBeVisible();
  });
});

test.describe("pages", () => {
  for (const path of ["/locations", "/map", "/community", "/favourites", "/compare", "/settings", "/settings/dietary", "/privacy", "/guidelines", "/about", "/admin"]) {
    test(`${path} renders`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }

  test("unknown food returns 404", async ({ page }) => {
    const res = await page.goto("/food/does-not-exist-123");
    expect(res?.status()).toBe(404);
  });

  test("security headers are set", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  });
});
