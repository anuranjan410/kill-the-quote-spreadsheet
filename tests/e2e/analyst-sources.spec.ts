import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// The analyst's source chips, with the model reply replaced by a fixed one (no model call, no cost).
const REPLY = {
  text: "EcoBoard is cheapest on L01 [S:ecoboard/L01]. Zenith answered the lab-test question [S:zenith/Q3]. Acme quoted L01 [S:acme/L01].",
  artifacts: [],
  toolCalls: [],
  iterations: 1,
  usage: { input: 0, output: 0 },
};

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto("/");
  const run = page.getByRole("button", { name: /Process all \(\d+\)|All processed/ });
  await expect(run).toBeVisible();
  if (await run.isEnabled()) await run.click();
  await expect(page.getByText(/12\/12 documents read/)).toBeVisible({ timeout: 180_000 });
  await page.close();
});

test.beforeEach(async ({ page }) => {
  await page.route("**/api/analyst", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(REPLY) }));
  await page.goto("/analyst");
  await page.getByLabel("Question").fill("Which supplier is cheapest on L01?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText(/EcoBoard is cheapest on L01/)).toBeVisible();
});

test("a line source opens the evidence drawer on the analyst page", async ({ page }) => {
  await page.getByRole("button", { name: /^Source: EcoBoard·L01, open the evidence$/ }).click();
  const dialog = page.getByRole("dialog", { name: /EcoBoard Solutions LLP · L01/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("How this number was made")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a question source links to that question in the questionnaire", async ({ page }) => {
  await page.getByRole("link", { name: /Source: Zenith·Q3, open the questionnaire/ }).click();
  await expect(page).toHaveURL(/\/compare#q-Q3$/);
  await expect(page.locator("#q-Q3")).toBeInViewport();
});

test("a made-up source is marked not found and is not clickable", async ({ page }) => {
  const bad = page.getByText("acme/L01");
  await expect(bad).toBeVisible();
  await expect(page.getByText("(source not found)")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /acme/i })).toHaveCount(0);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.map((x) => `${x.id}: ${x.nodes[0]?.target.join(" ")}`)).toEqual([]);
});
