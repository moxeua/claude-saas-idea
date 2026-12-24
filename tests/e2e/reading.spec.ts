import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, fine, OPEN, PAPER, somebody, test, WON } from "./helpers";

/** Every page of the website, found in the code, so that a new one cannot be forgotten. */
const site = readdirSync("src/app/(site)", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx")).map((f) => `/${join(f, "..")}`.replace(/\/\.$/, "/"));
const reader = [PAPER, OPEN, `${OPEN}/count`, WON, `${WON}/winners`, `${WON}/count`];

for (const path of [...site, "/login", "/signup", "/forgot", ...reader])
  test(`AC25 ${path} has no serious fault on a computer and on a phone`, async ({ page }) => {
    const answer = await page.goto(path);
    expect(answer!.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.title()).not.toMatch(/undefined|null/);
    await fine(page, path);
    await page.setViewportSize({ width: 360, height: 740 });
    await fine(page, `${path} on a phone`);
  });

test("AC25 the bar at the foot of a ballot never hides what the keyboard has reached", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto(OPEN);
  const hidden: string[] = [];
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press("Tab");
    const covered = await page.evaluate(() => {
      const bar = document.querySelector("[data-bar]")!;
      const at = document.activeElement!;
      if (at === document.body || bar.contains(at)) return null;
      const target = at.closest("label") ?? at;
      return target.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1 ? target.textContent!.slice(0, 40) : null;
    });
    if (covered) hidden.push(covered);
  }
  expect(hidden).toEqual([]);
});

test("AC25 the public pages can be read without JavaScript", async ({ browser }) => {
  const { page } = await somebody(browser, { javaScriptEnabled: false });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto(OPEN);
  await expect(page.locator("fieldset").first()).toBeVisible();
  await expect(page.getByText(/JavaScript/)).toBeVisible();
  await page.goto(`${WON}/winners`);
  await expect(page.getByText("Slate Street Pizza").first()).toBeVisible();
  await page.goto(`${WON}/count`);
  await expect(page.getByRole("heading", { name: "The record", exact: true })).toBeVisible();
});

test("no link on the website leads nowhere", async ({ page }) => {
  test.setTimeout(120_000);
  const found = new Map<string, string>();
  for (const path of [...site, ...reader]) {
    const html = await (await page.request.get(path)).text();
    for (const [, href] of html.matchAll(/<a[^>]+href="([^"]+)"/g)) if (/^\/(?!\/)/.test(href!)) found.set(href!.replaceAll("&amp;", "&").split("#")[0]!, path);
  }
  expect(found.size).toBeGreaterThan(30);
  const bad: string[] = [];
  await Promise.all([...found].map(async ([href, from]) => { const r = await page.request.get(href || "/"); if (r.status() >= 400) bad.push(`${r.status()} ${href} on ${from}`); }));
  expect(bad).toEqual([]);
});

test("what search engines and links in a chat need is there", async ({ page }) => {
  const map = await (await page.request.get("/sitemap.xml")).text();
  for (const path of site.filter((p) => !["/dpa", "/terms", "/privacy"].includes(p))) expect(map, path).toContain(path === "/" ? "<loc>" : `${path}<`);
  for (const path of ["/", "/pricing", OPEN, `${WON}/winners`]) {
    await page.goto(path);
    expect(await page.locator('meta[name="description"]').getAttribute("content"), path).toBeTruthy();
    const picture = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    const answer = await page.request.get(new URL(picture!).pathname + new URL(picture!).search);
    expect(answer.headers()["content-type"], path).toMatch(/^image\//);
  }
  expect((await page.request.get("/robots.txt")).status()).toBe(200);
  expect((await page.request.get("/no-such-paper/no-such-ballot")).status()).toBe(404);
});

test("pages carry the headers that protect them, and private ones are not kept", async ({ page }) => {
  const h = (await page.request.get("/")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect((await page.request.get(`/embed${OPEN}`)).headers()["content-security-policy"]).toContain("frame-ancestors *");
  expect((await page.request.get("/app", { maxRedirects: 0 })).status()).toBeGreaterThanOrEqual(300);
  expect((await page.request.get("/admin")).status()).toBe(404);
  expect((await page.request.get("/api/cron")).status()).toBe(401);
  expect((await page.request.get("/shop/" + "x".repeat(43))).status()).toBe(404);
});
