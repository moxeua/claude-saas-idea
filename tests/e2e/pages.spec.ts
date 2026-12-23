import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { checkSample, createCampaign, expect, signUp, test } from "./helpers";

const PUBLIC = ["/", "/backtest", "/check", "/tools/job-title-level", "/pricing", "/compare", "/guides", "/guides/lead-rejection-reasons", "/guides/lead-replacement-terms", "/guides/campaign-spec-template", "/guides/check-leads-before-delivery", "/docs/api", "/security", "/privacy", "/terms", "/dpa", "/support", "/login", "/signup", "/forgot"];

/** Automatic rules find a part of the accessibility problems. Keyboard and screen reader checks are in docs/testing.md. */
async function accessible(page: Page, path: string) {
  await page.evaluate(() => document.fonts.ready);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect(violations.map((v) => `${path}: ${v.id} ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}
async function fits(page: Page, path: string) {
  await page.setViewportSize({ width: 360, height: 760 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} is wider than a phone`).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("public pages: titles, descriptions, links, accessibility, phone width", async ({ page, request }) => {
  test.setTimeout(120_000);
  const titles = new Map<string, string>();
  const links = new Set<string>();
  for (const path of PUBLIC) {
    const answer = await page.goto(path);
    expect(answer!.status(), path).toBe(200);
    const title = await page.title();
    expect(titles.get(title), `${path} has the title of ${titles.get(title)}`).toBeUndefined();
    titles.set(title, path);
    expect(await page.locator("h1").count(), `${path} has one h1`).toBe(1);
    if (path !== "/forgot") expect((await page.locator('meta[name="description"]').getAttribute("content"))?.length ?? 0, `${path} description`).toBeGreaterThan(20);
    for (const href of await page.locator("a[href^='/']").evaluateAll((a) => a.map((x) => x.getAttribute("href")!.split("#")[0]!))) links.add(href);
    await accessible(page, path);
    await fits(page, path);
  }
  for (const href of links) expect((await request.get(href)).status(), `link to ${href}`).toBeLessThan(400);
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of PUBLIC.filter((p) => !["/login", "/forgot"].includes(p))) expect(map).toContain(`${path === "/" ? "" : path}</loc>`);
  expect((await request.get("/a-page-that-is-not-there")).status()).toBe(404);
});

test("app pages: accessibility and phone width, empty and filled", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page);
  const pages = ["/app", "/app/campaigns/new", "/app/clients", "/app/lists", "/app/refusals", "/app/settings", "/app/settings/people", "/app/settings/billing", "/app/settings/refer", "/app/settings/api", "/app/settings/data", "/app/settings/account", "/app/new-workspace"];
  const look = async (paths: string[]) => {
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await accessible(page, path);
      await fits(page, path);
    }
  };
  await look(pages);
  const campaign = await createCampaign(page);
  const file = await checkSample(page);
  await look(["/app", "/app/clients", `/app/campaigns/${campaign}`, `/app/campaigns/${campaign}/edit`, `/app/campaigns/${campaign}/refusals`, file, `${file}?show=fail`, `${file}?show=check`, `${file}/deliver`]);
  await page.getByLabel("Send the link to").fill("buyer@larkspur.example");
  await page.getByRole("button", { name: "Send to the client" }).click();
  await expect(page.getByRole("heading", { name: /^Delivery 1/ })).toBeVisible();
  const delivery = page.url();
  const link = await page.getByLabel("Link to the client page").inputValue();
  await look([delivery, link]);
});

test("paid plans say honestly that they are not on sale", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByText("Paid plans are not on sale yet")).toBeVisible();
  await signUp(page);
  await page.goto("/app/settings/billing");
  await expect(page.getByText("Paid plans are not on sale yet")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Choose|^Buy|^Upgrade/ })).toHaveCount(0);
});
