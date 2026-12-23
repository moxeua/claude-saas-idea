import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3210);
const url = `http://localhost:${port}`;

/** Runs against the production build with its own empty database in memory. Build first: npm run build. */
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
  use: { baseURL: url, actionTimeout: 8_000, navigationTimeout: 15_000, trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /mobile/ },
  ],
  webServer: {
    command: `npx next start -p ${port}`,
    url: `${url}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { PASSMUSTER_LOCAL: "1", LOCAL_DATABASE_DIR: "memory", LOCAL_MAIL_DIR: ".data/e2e-mail", APP_URL: url, ADMIN_EMAILS: "admin@passmuster.test", CRON_SECRET: "e2e-cron", DATABASE_URL: "", RESEND_API_KEY: "" },
  },
});
