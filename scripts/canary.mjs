// Uses a live site like a visitor: pages answer, the sample count adds up, and the free check finds the invented cheats.
// It makes no account and sends no votes. Run: CANARY_URL=https://… npm run canary
import { chromium } from "@playwright/test";

const base = process.env.CANARY_URL?.replace(/\/$/, "");
if (!base) throw new Error("Set CANARY_URL.");
const problems = [];
const check = (ok, text) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${text}`);
  if (!ok) problems.push(text);
};
const get = (path) => fetch(base + path, { signal: AbortSignal.timeout(20_000) });

const health = await get("/api/health");
check(health.ok, `health answers ${health.status}`);
await Promise.all(["/", "/pricing", "/sample", "/sample/winners", "/how-the-count-works", "/compare", "/guides", "/support", "/terms", "/privacy", "/login", "/signup", "/sitemap.xml", "/robots.txt", "/.well-known/security.txt"].map(async (path) => check((await get(path)).ok, `${path} answers`)));
const home = await get("/");
check(/default-src 'self'/.test(home.headers.get("content-security-policy") ?? ""), "pages carry the security policy");
if (base.startsWith("https:")) check(Boolean(home.headers.get("strict-transport-security")), "the browser is told to stay on https");
for (const path of ["/api/cron", "/admin"]) check([401, 404].includes((await get(path)).status) || (await (await get(path)).text()).includes("does not exist"), `${path} is closed to strangers`);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => check(false, `error on the page: ${e.message}`));
  await page.goto(`${base}/sample/count`);
  const rows = await page.locator("table").first().locator("tr").allInnerTexts();
  const voters = rows.slice(1).map((r) => Number(r.split("\t")[1].replaceAll(",", "")));
  const all = voters.pop();
  check(all > 0 && voters.reduce((s, n) => s + n, 0) === all, `the sample count adds up: ${voters.join(" + ")} = ${all}`);
  await page.goto(`${base}/tools/check-a-ballot`);
  await page.getByRole("button", { name: /Try our sample/ }).click();
  await page.getByRole("button", { name: "Check the ballot" }).click();
  const found = await page.getByRole("heading", { name: /worth a look/ }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  check(found, "the free check finds the invented cheats");
} finally {
  await browser.close();
}
console.log(problems.length ? `${problems.length} problems` : "All good");
process.exit(problems.length ? 1 : 0);
