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
    await expect(page.getByRole("link", { name: /Official page/ })).toHaveAttribute("href", /macnutrition\.mcmaster\.ca/);
    await expect(page.getByText(/from McMaster · updated/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Sources", exact: true })).toHaveAttribute("href", "/data");
  });
});

test.describe("data proof", () => {
  test("shows when and where each dataset was retrieved", async ({ page }) => {
    await page.goto("/data");
    await expect(page.getByRole("heading", { name: "Data sources and proof" })).toBeVisible();
    await expect(page.getByText(/Menu retrieved from/)).toContainText("macnutrition.mcmaster.ca");
    await expect(page.getByRole("heading", { name: "Recent syncs" })).toBeVisible();
  });
});

test.describe("tracker", () => {
  test("quick setup with a TouchNet balance, then log a dish", async ({ page }) => {
    await page.goto("/tracker");
    await page.getByRole("button", { name: /Residence meal plan/ }).click();
    await page.getByRole("button", { name: /^C\s*\$7,505$/ }).click();
    await expect(page.getByText(/official Trad C planner says you should be at about/)).toBeVisible();
    await page.getByLabel("Your balance on TouchNet 360").fill("1000");
    await page.getByRole("button", { name: "Start tracking" }).click();
    await expect(page.getByText("You can still spend today")).toBeVisible();
    await expect(page.getByText(/Official planner · Trad C/)).toBeVisible();
    await expect(page.getByText("$1,000.00").first()).toBeVisible();

    await page.goto("/search?price_min=5&price_max=6&sort=price_asc");
    await page.locator("main article h3 a").first().click();
    const priceText = await page.getByText("Listed price").locator("..").locator("span.font-display").textContent();
    const cents = Math.round(Number(priceText!.replace(/[$,]/g, "")) * 100);
    await page.getByRole("button", { name: "Log", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Added to your diary and recorded the purchase.")).toBeVisible();

    await page.goto("/tracker");
    // TouchNet shows Basic, which pays half the menu price (Basic takes the odd cent).
    const touchnet = (100000 - Math.ceil(cents / 2)) / 100;
    await expect(page.getByText(`$${touchnet.toLocaleString("en-CA", { minimumFractionDigits: 2 })}`).first()).toBeVisible();

    await page.getByLabel("Amount spent").fill("3.25");
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByText("−$3.25")).toBeVisible();
  });
});

test.describe("location menu", () => {
  test("filters a location's menu without leaving the page", async ({ page }) => {
    await page.goto("/locations/centro");
    const count = page.getByText(/^\d+ of \d+ dishes$/);
    const total = Number((await count.textContent())!.split(" of ")[1].split(" ")[0]);
    await page.getByRole("button", { name: "Halal", exact: true }).click();
    const halal = Number((await count.textContent())!.split(" of ")[0]);
    expect(halal).toBeGreaterThan(0);
    expect(halal).toBeLessThan(total);
    await page.getByPlaceholder("Search this menu").fill("chicken");
    const both = Number((await count.textContent())!.split(" of ")[0]);
    expect(both).toBeLessThanOrEqual(halal);
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(count).toHaveText(`${total} of ${total} dishes`);
  });
});

test.describe("pages", () => {
  for (const path of ["/locations", "/map", "/community", "/favourites", "/compare", "/settings", "/settings/dietary", "/privacy", "/terms", "/guidelines", "/about"]) {
    test(`${path} renders`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }

  test("admin page is hidden from signed-out visitors", async ({ page }) => {
    const res = await page.goto("/admin");
    expect(res?.status()).toBe(404);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
  });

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
