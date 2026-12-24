import { readdirSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Browser, type FrameLocator, type Page } from "@playwright/test";

const MAIL = ".data/e2e-mail";
/** The invented paper and its ballots, made by scripts/seed-demo.ts. */
export const DEMO = { email: "demo@fairest.test", password: /PASSWORD = "([^"]+)"/.exec(readFileSync("scripts/seed-demo.ts", "utf8"))![1]! };
export const YEAR = new Date().getUTCFullYear();
export const PAPER = "/the-quillhaven-courier";
export const OPEN = `${PAPER}/best-of-quillhaven-${YEAR + 1}`;
export const WON = `${PAPER}/best-of-quillhaven-${YEAR - 1}`;

let n = 0;
/** Every run and worker gets its own addresses, so tests can share one server. */
export const unique = (name: string) => `${name}-${Date.now().toString(36)}${process.pid.toString(36)}${n++}`;
const rand = () => Math.floor(Math.random() * 250) + 1;
const own = () => ({ "x-forwarded-for": `10.${rand()}.${rand()}.${rand()}` });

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
  extraHTTPHeaders: async ({}, use) => use(own()),
});
export function watch(page: Page, problems: string[]) {
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    // The browser logs every 4xx answer. Tests that expect one check it themselves.
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text());
  });
}
/** Somebody else, on a device of their own. */
export async function somebody(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ baseURL: `http://localhost:${process.env.E2E_PORT ?? 3210}`, extraHTTPHeaders: own(), ...options });
  const page = await context.newPage();
  const problems: string[] = [];
  watch(page, problems);
  return { page, context, problems };
}

/** The newest email of one kind to one address. */
export async function mail(to: string, template: string, not = ""): Promise<string> {
  let text = "";
  await expect(() => {
    const file = readdirSync(MAIL).filter((f) => f.endsWith(`-${template}-${to}.html`)).sort().at(-1);
    expect(file, `${template} email to ${to}`).toBeTruthy();
    text = readFileSync(`${MAIL}/${file}`, "utf8");
    expect(text).not.toBe(not);
  }).toPass({ timeout: 10_000 });
  return text;
}
export function linkIn(html: string, path: string): string {
  const found = html.match(new RegExp(`href="(http[^"]*${path}[^"]*)"`))?.[1];
  if (!found) throw new Error(`No link to ${path} in the email`);
  return found.replaceAll("&amp;", "&");
}

export const PASSWORD = "a long test sentence";
export async function signUp(page: Page, options: { name?: string; verify?: boolean; email?: string; path?: string } = {}) {
  const email = options.email ?? `${unique("user")}@fairest.test`;
  await page.goto(options.path ?? "/signup");
  await page.getByLabel("Your name").fill(options.name ?? "Robin Ashdown");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/app/start");
  if (options.verify) await confirmAddress(page, email);
  return email;
}
export async function confirmAddress(page: Page, email: string) {
  await page.goto(linkIn(await mail(email, "verify"), "/verify"));
  await page.getByRole("button", { name: /confirm/i }).click();
  await expect(page.getByRole("link", { name: /Fairest|ballot|desk/i }).first()).toBeVisible();
}
export async function signIn(page: Page, email = DEMO.email, password = DEMO.password) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/app/);
}
/** The paper of a new account. */
export async function paperOf(page: Page, name: string, place = "Elk Creek") {
  await page.getByLabel("Name of the paper or magazine").fill(name);
  await page.getByLabel("Town or area it covers").fill(place);
  await page.getByLabel("State or province").selectOption({ label: "Ohio" });
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "What do readers vote on?" })).toBeVisible();
}
/** Types a list into the paste box of the categories page and saves it. */
export async function pasteList(page: Page, categories: string[]) {
  await page.getByRole("button", { name: "Paste a list" }).click();
  await page.getByLabel("Paste the list here").fill(categories.map((c) => `Best ${c}\nWinner: Harbor ${c}\nFinalist: Pier ${c}`).join("\n\n"));
  await page.getByRole("button", { name: "Read it", exact: true }).click();
  await expect(page.getByLabel("What we found")).toContainText(`Harbor ${categories[0]}`);
  await page.getByRole("button", { name: /^(Use this list|Replace everything with them)$/ }).click();
  await page.getByRole("button", { name: /^Save/ }).first().click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
}
/** Dates and rules for a vote that is open now, then public. */
export async function openVoting(page: Page, ballot: string, least: number) {
  await page.goto(`${ballot}/rules`);
  await page.getByText("We put the names on").click();
  await page.getByLabel("Voting opens").fill(local(-3_600_000));
  await page.getByLabel("Voting closes").fill(local(14 * 86_400_000));
  await page.getByLabel("Categories a ballot needs at least").fill(String(least));
  await page.getByRole("group", { name: "Say how many winners advertise with you?" }).getByText(/^Yes/).click();
  await page.getByRole("button", { name: "Save rules and dates" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
}
export async function goPublic(page: Page, ballot: string) {
  await page.goto(ballot);
  await page.getByRole("button", { name: "Make it public" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Make it public" }).click();
}
export const ballotPath = async (page: Page) => { await page.waitForURL(/\/app\/ballots\/[0-9a-f-]{36}/); return /\/app\/ballots\/[0-9a-f-]{36}/.exec(page.url())![0]; };

/** What a date field expects, in the time zone of the paper. */
export const local = (ms: number, zone = "America/New_York") => new Date(Date.now() + ms).toLocaleString("sv-SE", { timeZone: zone, dateStyle: "short", timeStyle: "short" }).replace(" ", "T");

/** Fills in the first name of the first `many` races. */
export async function pickSome(page: Page | FrameLocator, many: number) {
  for (let i = 0; i < many; i++) await page.locator("fieldset").nth(i).locator("label").nth(0).click();
}
export async function castAndConfirm(page: Page | FrameLocator, email: string) {
  await page.getByRole("button", { name: "Cast my ballot" }).click();
  await page.getByLabel("Your email address").fill(email);
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("Code from the mail").fill(/(\d{3}) (\d{3})/.exec((await mail(email, "code")).replace(/<style[\s\S]*?<\/style>/g, ""))!.slice(1).join(""));
  await page.getByRole("button", { name: "Confirm my ballot" }).click();
  await expect(page.getByRole("heading", { name: "Your ballot is in" })).toBeVisible();
}

/** No serious fault, and nothing that sticks out sideways. */
export async function fine(page: Page, what = page.url()) {
  // The title is checked here and not by axe: a refresh of the page's data swaps it, and axe looks only once.
  await expect(page, `${what} has a title`).toHaveTitle(/\S/);
  // Colours are measured once the entrance of a panel is over.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  // A bar that stays on the screen covers half a link at some scroll positions. That is not the size of the link.
  await page.addStyleTag({ content: ".sticky { position: static !important }" });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).disableRules(["document-title"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((x) => x.html.slice(0, 160)).join(" | ")}`), what).toEqual([]);
  const [wide, window] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(wide, `${what} is wider than the screen`).toBeLessThanOrEqual(window!);
}
export { expect };
