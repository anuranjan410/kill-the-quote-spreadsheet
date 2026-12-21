import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// WCAG 2.2 A/AA automated scan of every screen, plus the evidence drawer. Automated checks catch roughly a third of
// accessibility issues; keyboard use is checked separately below.
const PAGES = [
  ["Inbox", "/"],
  ["Comparison", "/compare"],
  ["Exceptions", "/exceptions"],
  ["Ask the analyst", "/analyst"],
  ["Award", "/award"],
  ["RFx copilot", "/copilot"],
  ["Ledger", "/ledger"],
] as const;

const scan = (page: import("@playwright/test").Page) =>
  new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();

const summary = (v: Awaited<ReturnType<typeof scan>>["violations"]) =>
  v.map((x) => `${x.impact} ${x.id}: ${x.help} (${x.nodes.length}) e.g. ${x.nodes[0]?.target.join(" ")}`).join("\n");

test.beforeAll(async ({ browser }) => {
  // Make sure the grid has data (cached extractions, no model calls).
  const page = await browser.newPage();
  await page.goto("/");
  const run = page.getByRole("button", { name: /Process all \(\d+\)|All processed/ });
  await expect(run).toBeVisible();
  if (await run.isEnabled()) await run.click();
  await expect(page.getByText(/12\/12 documents read/)).toBeVisible({ timeout: 180_000 });
  await page.close();
});

for (const [name, url] of PAGES) {
  test(`a11y: ${name}`, async ({ page }) => {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const r = await scan(page);
    expect(r.violations, summary(r.violations)).toEqual([]);
  });
}

test("a11y: evidence drawer", async ({ page }) => {
  await page.goto("/compare");
  await page.getByRole("button", { name: /^Northstar Packaging Industries L01:/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const r = await scan(page);
  expect(r.violations, summary(r.violations)).toEqual([]);
});

test("keyboard: the grid opens the drawer, and Escape closes it and returns focus", async ({ page }) => {
  await page.goto("/compare");
  const cell = page.getByRole("button", { name: /^Northstar Packaging Industries L01:/ });
  await cell.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(cell).toBeFocused();
});
