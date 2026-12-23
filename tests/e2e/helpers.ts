import { readdirSync, readFileSync } from "node:fs";
import { expect, test as base, type Browser, type Page } from "@playwright/test";

const MAIL = ".data/e2e-mail";
let n = 0;
/** Every run and worker gets its own addresses, so tests can share one server. */
export const unique = (name: string) => `${name}-${Date.now().toString(36)}${process.pid.toString(36)}${n++}`;

/** Fails a test when the page logs an error or breaks the content security policy. */
export const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ page }, use) => {
      const problems: string[] = [];
      watch(page, problems);
      await use();
      expect(problems, "errors in the browser console").toEqual([]);
    },
    { auto: true },
  ],
  // Limits are counted per address, so each test arrives from its own.
  extraHTTPHeaders: async ({}, use) => use({ "x-forwarded-for": `10.${rand()}.${rand()}.${rand()}` }),
});
const rand = () => Math.floor(Math.random() * 250) + 1;
export function watch(page: Page, problems: string[]) {
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    // The browser logs every 4xx answer. Tests that expect one check it themselves.
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text());
  });
}

/** The newest email of one kind to one address. */
export async function mail(to: string, template: string): Promise<string> {
  let text = "";
  await expect(() => {
    const file = readdirSync(MAIL).filter((f) => f.endsWith(`-${template}-${to}.html`)).sort().at(-1);
    expect(file, `${template} email to ${to}`).toBeTruthy();
    text = readFileSync(`${MAIL}/${file}`, "utf8");
  }).toPass({ timeout: 10_000 });
  return text;
}
export function linkIn(html: string, path: string): string {
  const found = html.match(new RegExp(`href="(http[^"]*${path}[^"]*)"`))?.[1];
  if (!found) throw new Error(`No link to ${path} in the email`);
  return found.replaceAll("&amp;", "&");
}

export const PASSWORD = "a long test sentence";
export async function signUp(page: Page, options: { name?: string; company?: string; verify?: boolean; email?: string; path?: string } = {}) {
  const email = options.email ?? `${unique("user")}@passmuster.test`;
  const company = options.company ?? "Fernhill Media";
  await page.goto(options.path ?? "/signup");
  await page.getByLabel("Your name").fill(options.name ?? "Robin Ashdown");
  await page.getByLabel("Company").fill(company);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/app");
  if (options.verify !== false) {
    await page.goto(linkIn(await mail(email, "verify"), "/verify"));
    await page.getByRole("button", { name: /confirm/i }).click();
    await page.getByRole("link", { name: "Open Passmuster" }).click();
    await page.waitForURL("**/app");
  }
  return { email, company };
}

/** The spec of the sample: IT and security managers and above, US and UK, 200 people or more, 2 per company. */
export async function createCampaign(page: Page, o: { client?: string; name?: string; booked?: string; price?: string } = {}) {
  await page.goto("/app/campaigns/new");
  await page.getByPlaceholder("Client's name").fill(o.client ?? "Larkspur Software");
  await page.getByLabel("Campaign name").fill(o.name ?? "Cloud security report");
  await page.getByLabel("Leads ordered").fill(o.booked ?? "12");
  await page.getByLabel("Price per lead").fill(o.price ?? "45");
  await page.getByLabel("Cost per lead").fill("20");
  for (const x of ["Manager", "Director", "Head of", "Vice president", "C-level"]) await page.getByRole("group", { name: "Level" }).getByText(x, { exact: true }).click();
  for (const x of ["IT", "Security"]) await page.getByRole("group", { name: "Department" }).getByText(x, { exact: true }).click();
  for (const x of ["United States", "United Kingdom"]) {
    await page.getByRole("combobox", { name: "Countries", exact: true }).fill(x);
    await page.getByRole("option", { name: x, exact: true }).click();
  }
  await page.getByLabel("Smallest number of employees").fill("200");
  await page.getByLabel("Leads per company").fill("2");
  await page.getByRole("button", { name: "Create campaign" }).click();
  await page.waitForURL(/\/app\/campaigns\/[0-9a-f-]{36}$/);
  return page.url().split("/").at(-1)!;
}

export async function checkSample(page: Page) {
  await page.getByRole("button", { name: "Use a sample with invented leads" }).click();
  await page.getByRole("button", { name: "Check 20 leads" }).click();
  await page.waitForURL(/\/app\/files\//);
  return page.url();
}
export async function upload(page: Page, name: string, csv: string) {
  await page.locator('input[type="file"]').first().setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(csv) });
}
export const copies = (page: Page) => page.getByRole("navigation", { name: "Results" });
/** Opens one copy and waits until its leads are shown. */
export async function openCopy(page: Page, name: RegExp) {
  await copies(page).getByRole("link", { name }).click();
  await expect(copies(page).getByRole("link", { name })).toHaveAttribute("aria-current", "true");
}
export async function guest(browser: Browser) {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `10.${rand()}.${rand()}.${rand()}` } });
  const page = await context.newPage();
  const problems: string[] = [];
  watch(page, problems);
  return { page, context, problems };
}
export { expect };
