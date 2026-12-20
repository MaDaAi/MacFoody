import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("daily welcome card shows once a day and can be turned off", async ({ page }) => {
  await page.goto("/");
  const card = page.getByRole("dialog", { name: "Today at Mac" });
  // The card only appears when today's menu has been synced.
  const latest = await page.getByRole("heading", { level: 1 }).textContent();
  test.skip(latest !== "Today's menu", "today's menu isn't synced in this data snapshot");
  await expect(card).toBeVisible();
  await card.getByLabel("Don't show this again").check();
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(card).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("macfoody:welcome"))).toBe("off");
});
