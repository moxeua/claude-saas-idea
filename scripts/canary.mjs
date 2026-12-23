// Uses the live site like a visitor: pages answer, and the checker gives the known result for the sample.
// It creates no account and sends no data. Run: CANARY_URL=https://... node scripts/canary.mjs
import { chromium } from "@playwright/test";

const base = process.env.CANARY_URL?.replace(/\/$/, "");
if (!base) throw new Error("Set CANARY_URL.");
const problems = [];
const check = (ok, text) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${text}`);
  if (!ok) problems.push(text);
};

const health = await fetch(`${base}/api/health`);
check(health.ok, `health answers ${health.status}`);
for (const path of ["/", "/pricing", "/security", "/privacy", "/login", "/signup", "/sitemap.xml", "/robots.txt"]) {
  const r = await fetch(base + path);
  check(r.ok, `${path} answers ${r.status}`);
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => check(false, `error on the page: ${e.message}`));
  await page.goto(`${base}/check`);
  await page.getByRole("button", { name: "Use a sample file" }).click();
  await page.getByRole("button", { name: "Check the leads" }).click();
  await page.getByText("20 leads checked").waitFor({ timeout: 20_000 });
  for (const label of ["10 Passes", "2 Needs a look", "8 Fails"]) {
    const [n, name] = [label.split(" ")[0], label.slice(label.indexOf(" ") + 1)];
    check(await page.getByText(new RegExp(`^${n}\\s*${name}$`)).first().isVisible().catch(() => false), `sample gives ${label}`);
  }
} finally {
  await browser.close();
}
process.exit(problems.length ? 1 : 0);
