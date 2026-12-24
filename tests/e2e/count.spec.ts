import type { Locator, Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import jsQR from "jsqr";
import { ballotPath, expect, fine, goPublic, linkIn, mail, openVoting, PAPER, pasteList, signIn, somebody, test, unique } from "./helpers";

test("the evening of the count: held voters, second looks, first places, the winners", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await page.getByRole("link", { name: "Best Holiday Shopping" }).click();
  await page.getByRole("link", { name: "Go to the count" }).click();
  await expect(page.getByRole("heading", { name: "Finish the count" })).toBeVisible();
  await fine(page, "count before the lock");
  // AC62: nothing on any screen says who is ahead. The form for paper votes has every name, in the order of the ballot.
  const names = ["Slate Street Pizza", "Two Geese Bakery", "Dunmore Plumbing"];
  const quiet = async () => {
    const text = await page.locator("main").evaluate((main) => { const copy = main.cloneNode(true) as HTMLElement; copy.querySelectorAll("form").forEach((f) => f.remove()); return copy.textContent ?? ""; });
    for (const name of names) expect(text).not.toContain(name);
  };
  await quiet();
  const reader = await somebody(browser);
  await reader.page.goto(`${PAPER}/best-holiday-shopping/count`);
  await expect(reader.page.getByText(/Nobody can see who is ahead until the count is finished/)).toBeVisible();
  await fine(reader.page, "count page during the last checks");

  const rises = page.getByRole("button", { name: "Ask for a second look" });
  if (await rises.count()) {
    await rises.first().click();
    await expect(page.getByText(/^The answers appear here on /).first()).toBeVisible();
  }
  if (await page.getByRole("link", { name: "Look at them" }).count()) {
    await page.getByRole("link", { name: "Look at them" }).click();
    await fine(page, "held voters");
    await page.getByRole("checkbox").nth(1).check();
    await page.getByLabel("Reason to count them").selectOption("household");
    await page.getByRole("button", { name: "Count", exact: true }).click();
    await page.goBack();
  }
  // Ballots from the print edition: only whole numbers, and a slip of the finger leaves the saved ones alone.
  const category = page.locator("form details").first();
  await category.locator("summary").click();
  const total = category.getByRole("textbox").first();
  const savePaper = page.getByRole("button", { name: "Save paper votes" });
  await total.fill("12");
  await savePaper.click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  for (const slip of ["-12", "2.5", "twelve"]) {
    await total.fill(slip);
    await savePaper.click();
    await expect(page.getByText(`“${slip}” is not a number of votes`)).toBeVisible();
  }
  await page.reload();
  await category.locator("summary").click();
  await expect(total).toHaveValue("12");

  // AC69: one mail to voters of every first place and to others drawn by the same lot, once.
  await page.getByRole("button", { name: "Ask the voters of every first place" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Send the mails" }).click();
  await expect(page.getByRole("button", { name: "Ask the voters of every first place" })).toHaveCount(0);
  await fine(page, "first places asked");
  await quiet();
  await expect(savePaper).toHaveCount(0);

  // One of those voters opens the mail and answers.
  await expect.poll(asked).toBeTruthy();
  await reader.page.goto(linkIn(await mail(asked()!, "look"), "/look"));
  await expect(reader.page.getByRole("heading", { name: "Did you vote in Best Holiday Shopping?" })).toBeVisible();
  await fine(reader.page, "the question to a voter");
  await reader.page.getByRole("button", { name: "Yes, that was me" }).click();
  await expect(reader.page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  await page.getByRole("button", { name: "Finish the count" }).click();
  // Finishing now is allowed, but nobody does it without knowing, and readers are told.
  await expect(page.getByRole("dialog").getByText(/If you finish now, their answers are lost/)).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Finish the count" }).click();
  await expect(page.getByRole("heading", { name: "Winners", exact: true })).toBeVisible();
  await fine(page, "count after the lock");
  // Still a secret outside.
  expect((await reader.page.request.get(`${PAPER}/best-holiday-shopping/winners`, { maxRedirects: 0 })).status()).not.toBe(200);
  await page.getByRole("button", { name: "Publish the winners" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish the winners" }).click();
  await expect(page.getByLabel("Link to the winners")).toBeVisible();
  await reader.page.goto(`${PAPER}/best-holiday-shopping/winners`);
  await expect(reader.page.getByText("First", { exact: true }).first()).toBeVisible();
  await reader.page.getByRole("link", { name: "How the votes were counted" }).first().click();
  await expect(reader.page.getByRole("heading", { name: "How the votes were counted" })).toBeVisible();
  await expect(reader.page.getByText(/the publisher finished the count before their two days to answer were over, so there is no result/)).toBeVisible();
  expect(reader.problems).toEqual([]);

  // Too late to answer now.
  await reader.page.goto(linkIn(await mail(asked()!, "look"), "/look"));
  await expect(reader.page.getByRole("heading", { name: "The count is finished" })).toBeVisible();

  // The lists can be downloaded, and every vote can be added up again.
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "All votes added up" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
});

/** The address of a voter who got "Did you vote?" for this ballot. The demo's older ballots have such mails too. */
const asked = () => /-look-(.+)\.html$/.exec(readdirSync(".data/e2e-mail").filter((f) => f.includes("-look-")).sort().findLast((f) => readFileSync(`.data/e2e-mail/${f}`, "utf8").includes("Best Holiday Shopping")) ?? "")?.[1];

test("AC15, AC17 and AC36: a business claims its page, orders a bigger entry, and it shows once it is paid", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signIn(page);
  const { ballot, url } = await ownBallot(page);
  await page.goto(`${ballot}/selling`);
  await page.getByRole("button", { name: "Offer this" }).first().click();
  await page.getByLabel("Your payment link").fill("https://buy.stripe.com/test_example");
  await page.getByRole("button", { name: "Put it on sale" }).click();
  await expect(page.getByText("0 sold or reserved")).toBeVisible();
  await fine(page, "selling");

  const shop = await somebody(browser);
  const email = `${unique("shop")}@example.com`;
  await shop.page.goto(url);
  await shop.page.getByRole("link", { name: "About Harbor Bakery" }).click();
  await shop.page.getByText(/Is this your business/).click();
  await shop.page.getByLabel("Your name").fill("Sam Ortiz");
  await shop.page.getByLabel("Email address of the business").fill(email);
  await shop.page.getByRole("button", { name: "This is my business" }).click();
  await expect(shop.page.getByText(/Look in your mail/)).toBeVisible();
  await shop.page.goto(linkIn(await mail(email, "claimConfirm"), "/shop/"));
  await fine(shop.page, "shop confirms");
  await shop.page.getByRole("button", { name: "This is my address" }).click();
  await expect(shop.page.getByText("Your address is confirmed")).toBeVisible();
  const key = shop.page.url();

  await page.reload();
  await page.getByRole("button", { name: "This is their business" }).click();
  await mail(email, "claimAccepted");
  await shop.page.goto(key);
  await expect(shop.page.getByRole("heading", { name: "Stand out on the ballot" })).toBeVisible();
  await fine(shop.page, "shop's own page");
  await shop.page.getByRole("button", { name: "Reserve it" }).click();
  await expect(shop.page.getByRole("link", { name: "Pay now" }).first()).toHaveAttribute("href", /^https:\/\/buy\.stripe\.com\/test_example/);
  await page.reload();
  await page.getByRole("button", { name: "Mark as paid" }).click();
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();

  await shop.page.goto(key);
  await shop.page.getByLabel("Text").fill("Bread from a wood oven since 1974.");
  await shop.page.getByRole("button", { name: /^Save/ }).first().click();
  await expect(shop.page.getByText(/Saved/).first()).toBeVisible();
  await shop.page.getByRole("link", { name: "Poster to print" }).click();
  await expect(shop.page.getByRole("heading", { name: /Harbor Bakery/ })).toBeVisible();
  await fine(shop.page, "poster");
  // What a phone sees in the window of the shop. AC15
  const code = await scan(shop.page, shop.page.getByRole("img", { name: /opens our page/ }));
  await shop.page.goto(code);
  await expect(shop.page.locator("h1")).toContainText("Harbor Bakery");
  expect(new URL(shop.page.url()).pathname).toContain(new URL(url, code).pathname);
  await shop.page.goto(url);
  const entry = shop.page.locator("li").filter({ hasText: "Harbor Bakery" }).first();
  await expect(entry).toContainText("Paid");
  await expect(entry).toContainText("wood oven");
  expect(shop.problems).toEqual([]);
});

/** Photographs a QR code and reads it the way a phone does. */
async function scan(page: Page, code: Locator): Promise<string> {
  const png = (await code.screenshot()).toString("base64");
  const { data, width, height } = await page.evaluate(async (b64) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
    const canvas = new OffscreenCanvas(picture.width, picture.height);
    const brush = canvas.getContext("2d")!;
    brush.drawImage(picture, 0, 0);
    return { data: [...brush.getImageData(0, 0, picture.width, picture.height).data], width: picture.width, height: picture.height };
  }, png);
  const read = jsQR(new Uint8ClampedArray(data), width, height);
  expect(read, "the code can be read").not.toBeNull();
  return read!.data;
}

/** A fresh public ballot of the demo paper, with nominations over and voting open. */
async function ownBallot(page: Page) {
  await page.goto("/app/start");
  const title = unique("Best of the Harbor").replace(/-/g, " ");
  await page.getByLabel("Name of the ballot").fill(title);
  await page.getByText("An empty ballot").click();
  await page.getByRole("button", { name: "Create the ballot" }).click();
  const ballot = await ballotPath(page);
  await page.goto(`${ballot}/categories`);
  await pasteList(page, ["Bakery", "Florist", "Gym"]);
  await openVoting(page, ballot, 1);
  await goPublic(page, ballot);
  await expect(page.getByRole("heading", { name: /Voting is open until/ })).toBeVisible();
  await page.goto(`${ballot}/share`);
  return { ballot, url: new URL(await page.getByLabel("Link to the ballot").inputValue()).pathname };
}
