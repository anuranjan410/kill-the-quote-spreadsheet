import { expect, test } from "@playwright/test";

// Read-only: opens the evidence drawer and checks keyboard focus stays inside it, and the decision area is on screen.
test("evidence drawer traps focus and keeps the decision area in view", async ({ page }) => {
  await page.goto("/compare");
  await page.locator("table tbody td button").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const decide = dialog.getByRole("region", { name: "Decide" });
  await expect(decide).toBeInViewport();
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a blocked cell shows one blocked verdict in the drawer, not two", async ({ page }) => {
  await page.goto("/compare");
  await page.locator("table tbody td button", { hasText: /blocked/i }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const header = dialog.locator("section").first();
  await expect(header.getByText(/^\s*⛔?\s*Blocked\s*$/i)).toHaveCount(1);
});
