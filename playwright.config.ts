import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3210);
const url = `http://localhost:${port}`;

/** Runs against the production build, on a fresh copy of the demo data. Build first: npm run build. */
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: url, actionTimeout: 8_000, navigationTimeout: 15_000, trace: "off", screenshot: "only-on-failure", launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /mobile/ },
  ],
  webServer: { command: "node tests/e2e/server.mjs", url: `${url}/api/health`, reuseExistingServer: !process.env.CI, timeout: 90_000, env: { E2E_PORT: String(port) } },
});
