import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("first open asks to agree to the terms, then shows the daily card once", async ({ page }) => {
  await page.goto("/");
  const terms = page.getByRole("dialog", { name: "Before you start" });
  await expect(terms).toBeVisible();
  const go = terms.getByRole("button", { name: "Agree and continue" });
  await expect(go).toBeDisabled();
  await terms.getByLabel(/I have read and agree/).check();
  await expect(go).toBeDisabled();
  await terms.getByLabel("I am 13 years of age or older.").check();
  await go.click();
  await expect(terms).toBeHidden();

  // The card only appears when today's menu has been synced.
  const heading = await page.getByRole("heading", { level: 1 }).textContent();
  test.skip(heading !== "Today's menu", "today's menu isn't synced in this data snapshot");
  const card = page.getByRole("dialog", { name: "Today at Mac" });
  await expect(card).toBeVisible();
  await card.getByLabel("Don't show this again").check();
  await card.getByRole("button", { name: "Got it" }).click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(card).toBeHidden();
  await expect(terms).toBeHidden();
});

test("legal pages stay readable before agreeing", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
