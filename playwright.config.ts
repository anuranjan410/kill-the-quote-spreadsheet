import { defineConfig, devices } from "@playwright/test";

// Runs against an already running app: `npm run dev -- --port 3210` locally, or E2E_BASE_URL=https://... for the live site.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 6 * 60_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "tests/e2e/report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3210",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: process.env.DEMO_PASSCODE ? { "x-demo-passcode": process.env.DEMO_PASSCODE } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
