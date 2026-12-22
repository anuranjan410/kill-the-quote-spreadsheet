import { expect, test, type Page } from "@playwright/test";

// The whole demo path, in order, on the real app with real Claude calls (clarification + copilot draft).
// Resets the demo first and last. Extraction results are cached, so "Process all" makes no model calls.
test.describe.configure({ mode: "serial" });

const errors: string[] = [];
let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("role", "buyer"));
});

test.afterAll(async ({ request }) => {
  await request.post("/api/reset", { data: {}, headers: { "x-role": "buyer", "x-actor": "e2e" } });
  await page.close();
});

async function role(r: "buyer" | "approver") {
  await page.getByLabel("Acting as").selectOption(r);
}
const nav = (name: string) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: new RegExp(`^${name}`) }).click();

test("1. inbox: reset, then read all 12 supplier documents", async () => {
  await page.getByRole("button", { name: "Reset demo" }).click();
  const process = page.getByRole("button", { name: /Process all \(\d+\)/ });
  await expect(process).toBeEnabled();
  await process.click();
  await expect(page.getByRole("button", { name: "All processed" })).toBeVisible({ timeout: 180_000 });
  await expect(page.getByText(/12\/12 documents read/)).toBeVisible();
});

test("2. comparison grid: 5 suppliers, blocked USD cell explains why", async () => {
  await nav("Comparison");
  for (const s of ["Northstar", "PrimeCorr", "EcoBoard", "MetroPack", "Zenith"]) await expect(page.getByRole("columnheader", { name: new RegExp(s) }).first()).toBeVisible();
  await page.getByRole("button", { name: /^MetroPack Global L01: blocked/ }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText(/no buyer-approved FX/i).first()).toBeVisible();
  await expect(drawer.getByRole("button", { name: /Approve.*rate/i })).toBeDisabled(); // buyer cannot approve FX
  await drawer.getByRole("button", { name: /Close/ }).click();
});

test("3. finance approver approves an FX rate; the USD cell gets a rupee price", async () => {
  await role("approver");
  await page.getByRole("button", { name: /^MetroPack Global L01: blocked/ }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("button", { name: /Approve.*rate/i }).click();
  await drawer.getByLabel("INR per USD").fill("84.6");
  await drawer.getByLabel("Rate source and date").fill("RBI reference 16-Dec-2026 (e2e)");
  await drawer.getByRole("button", { name: "Approve rate" }).click();
  await expect(page.getByRole("button", { name: /^MetroPack Global L01: ₹/ })).toBeVisible();
  await drawer.getByRole("button", { name: /Close/ }).click().catch(() => {});
  await role("buyer");
});

test("4. exceptions: Claude drafts a clarification email for one supplier only", async () => {
  await nav("Exceptions");
  const card = page.locator("div").filter({ has: page.getByRole("heading", { name: /^MetroPack Global/ }) }).last();
  await card.getByRole("button", { name: "Select blocking and review items" }).click();
  await card.getByRole("button", { name: /Draft clarification email \(\d+\)/ }).click();
  // heading -> header row -> the draft card
  const draft = page.getByRole("heading", { name: "Draft saved to the outbox (not sent)" }).locator("xpath=../..");
  await expect(draft).toBeVisible({ timeout: 120_000 });
  const text = await draft.innerText();
  expect(text).toContain("To: export@metropack.example");
  expect(text).toContain("MetroPack");
  for (const other of ["Northstar", "PrimeCorr", "EcoBoard", "Zenith"]) expect(text, `draft must not mention ${other}`).not.toContain(other);
});
test("5. award: buyer submits, approver approves, Excel export downloads", async () => {
  await nav("Award");
  await expect(page.getByText(/₹/).first()).toBeVisible();
  const ack = page.getByRole("checkbox", { name: /acknowledge/ });
  if (await ack.count()) await ack.check();
  await page.getByLabel("Note for the approver").fill("Base case, capacity respected (e2e)");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByText("PENDING APPROVAL").first()).toBeVisible();

  const dl = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download this scenario (Excel)" }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/\.xlsx$/);

  await role("approver");
  await page.getByLabel("Approval comment").first().fill("Approved within budget (e2e)");
  await page.getByRole("button", { name: "Approve", exact: true }).first().click();
  await expect(page.getByText("APPROVED", { exact: true }).first()).toBeVisible();
  await role("buyer");
});

test("6. ledger: chain intact and the decisions are recorded", async () => {
  await nav("Ledger");
  await expect(page.getByText(/Chain intact · \d+ entries/)).toBeVisible();
  for (const t of ["fx approved", "clarification drafted", "award submitted", "award approved"]) await expect(page.getByText(t, { exact: true }).first()).toBeVisible();
});

test("7. RFx copilot: Claude drafts an RFQ from plain words; release goes to the outbox only", async () => {
  await nav("RFx copilot");
  await page.getByRole("button", { name: /^Packaging for a plant/ }).click();
  await page.getByRole("button", { name: "Draft RFQ" }).click();
  await expect(page.getByLabel("RFQ title")).toBeVisible({ timeout: 180_000 });
  await expect(page.getByLabel("Email body")).not.toBeEmpty();
  const confirm = page.getByRole("checkbox", { name: /I have checked these/ });
  if (await confirm.count()) {
    await expect(page.getByRole("button", { name: /^Release to/ })).toBeDisabled(); // assumptions must be reviewed first
    await confirm.check();
  }
  // Act like the buyer: any line the copilot could not size (it asks instead of inventing) gets a quantity.
  for (const q of await page.getByLabel(/^L\d+ quantity$/).all()) if (!(await q.inputValue())) await q.fill("1000");
  // The copilot may leave [bracketed] placeholders for the buyer to settle; the release gate must refuse them until edited.
  for (const f of await page.locator("main input:not([type]), main textarea").all()) {
    const v = await f.inputValue();
    if (/\[[^\]]*\]/.test(v)) await f.fill(v.replace(/\[[^\]]*\]/g, "as agreed with supplier"));
  }
  await expect(page.getByText(/Fix before releasing/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Release to/ }).click();
  await expect(page.getByText(/invitation\(s\) placed in the outbox/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Released" })).toBeDisabled(); // no double release
});

test("8. no page errors or console errors on the way", async () => {
  expect(errors, errors.join("\n")).toEqual([]);
});
