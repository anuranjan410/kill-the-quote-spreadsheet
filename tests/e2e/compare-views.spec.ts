import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Comparison view switcher: table stays the default, charts are honest, keyboard works. Cached data only, no model calls.
const scan = (page: import("@playwright/test").Page) =>
  new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto("/");
  const run = page.getByRole("button", { name: /Process all \(\d+\)|All processed/ });
  await expect(run).toBeVisible();
  if (await run.isEnabled()) await run.click();
  await expect(page.getByText(/12\/12 documents read/)).toBeVisible({ timeout: 180_000 });
  await page.close();
});

test("table is the default view and an unknown ?view= falls back to it", async ({ page }) => {
  await page.goto("/compare?view=bogus");
  await expect(page.getByRole("tab", { name: "Table" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /^Northstar Packaging Industries L01:/ })).toBeVisible();
});

test("arrow keys switch views and the URL remembers the choice", async ({ page }) => {
  await page.goto("/compare");
  await page.getByRole("tab", { name: "Table" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Heatmap" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Heatmap" })).toBeFocused();
  await expect(page).toHaveURL(/view=heatmap/);
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Coverage" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(page.getByRole("tab", { name: "Table" })).toHaveAttribute("aria-selected", "true");
  await expect(page).not.toHaveURL(/view=/);
});

test("a heatmap cell opens the same evidence drawer", async ({ page }) => {
  await page.goto("/compare?view=heatmap");
  // Only the active view is rendered, so the name is unique.
  await page.getByRole("button", { name: /^Northstar Packaging Industries L01:/ }).click();
  await expect(page.getByRole("dialog", { name: /Northstar Packaging Industries · L01/ })).toBeVisible();
});

test("coverage counts add up to 30 for every supplier", async ({ page }) => {
  await page.goto("/compare?view=coverage");
  const rows = page.getByRole("table", { name: /Coverage by supplier/ }).locator("tbody tr");
  await expect(rows).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    const nums = (await rows.nth(i).locator("td").allInnerTexts()).slice(0, 4).map(Number);
    expect(nums.reduce((a, b) => a + b, 0)).toBe(30);
  }
});

for (const v of ["heatmap", "coverage"]) {
  test(`a11y: comparison ${v} view`, async ({ page }) => {
    await page.goto(`/compare?view=${v}`);
    await expect(page.getByRole("tab", { name: new RegExp(v, "i") })).toHaveAttribute("aria-selected", "true");
    const r = await scan(page);
    expect(r.violations, r.violations.map((x) => `${x.id}: ${x.help} e.g. ${x.nodes[0]?.target.join(" ")}`).join("\n")).toEqual([]);
  });
}
