import { readdirSync, readFileSync } from "node:fs";
import type { Request } from "@playwright/test";
import { ballotPath, DEMO, expect, fine, paperOf, signIn, signUp, test, unique } from "./helpers";

test("AC55 and AC56: an old ballot is checked without an account, and the file never leaves the browser", async ({ page }) => {
  const sent: Request[] = [];
  await page.goto("/tools/check-a-ballot");
  await expect(page.getByRole("button", { name: /Try our sample/ })).toBeVisible();
  page.on("request", (r) => sent.push(r));
  const rows = Array.from({ length: 240 }, (_, i) => `5/${1 + (i % 20)}/2025 ${8 + (i % 12)}:${String(i % 60).padStart(2, "0")}:11,secret.voter${i}@example.com,${i % 3 ? "Joe’s" : "Slate Street"},${i % 2 ? "Rise" : "Loaf"}`);
  await page.locator('input[type="file"]').setInputFiles({ name: "votes.csv", mimeType: "text/csv", buffer: Buffer.from(["Timestamp,Email Address,Best Pizza,Best Bakery", ...rows].join("\n")) });
  await expect(page.getByRole("heading", { name: "Did we read the columns right?" })).toBeVisible();
  await fine(page, "columns");
  await page.getByRole("button", { name: "Check the ballot" }).click();
  await expect(page.getByText("240", { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/IP address|connection/i).first()).toBeVisible();
  await fine(page, "report");
  for (const r of sent) expect(`${r.url()} ${r.postData() ?? ""}`).not.toMatch(/secret\.voter|Slate|votes\.csv/);
  expect(sent.filter((r) => (r.postDataBuffer()?.length ?? 0) > 2_000)).toEqual([]);
});

test("AC55: the sample file of the check shows something to see", async ({ page }) => {
  await page.goto("/tools/check-a-ballot");
  await page.getByRole("button", { name: /Try our sample/ }).click();
  await page.getByRole("button", { name: "Check the ballot" }).click();
  await expect(page.getByRole("heading", { name: /worth a look/ })).toBeVisible();
  await expect(page.getByText("Dentist").first()).toBeVisible();
});

test("AC55: rules, poster and categories come without an account", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tools/rules");
  const text = page.getByLabel("Text of the rules");
  await page.getByLabel(/Name of (the|your) (paper|publication)/i).first().fill("Elk Creek Herald");
  await expect(text).toContainText("Elk Creek Herald");

  await page.goto("/tools/poster");
  await page.getByLabel(/name/i).first().fill("Harbor Bakery");
  await page.getByLabel(/address|link/i).first().fill("elkcreek.example.com/best-of");
  await expect(page.getByRole("img", { name: /code/i }).or(page.locator("svg[role=img]")).first()).toBeVisible();
  await fine(page, "poster");

  await page.goto("/tools/categories");
  await page.getByRole("button", { name: "None", exact: true }).click();
  await page.getByText("Bakery", { exact: true }).click();
  await page.getByText("Brewery", { exact: true }).click();
  await expect(page.getByText("2 chosen").first()).toBeVisible();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("FOOD\nBakery\n\nDRINKS AND GOING OUT\nBrewery");
  // And they come along into a new account.
  await page.getByRole("button", { name: "Make a ballot with these" }).click();
  await page.waitForURL(/\/signup/);
  await signUp(page, { path: "/signup?from=categories" });
  await paperOf(page, unique("Tool paper"));
  await expect(page.getByText("What you prepared: the category list")).toBeVisible();
  await page.getByRole("button", { name: "Create the ballot" }).click();
  await page.goto(`${await ballotPath(page)}/categories`);
  await expect(page.getByLabel("Category", { exact: true })).toHaveCount(2);
});

test("AC27: winners pages can be pasted as they are", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, DEMO.email, DEMO.password);
  await page.getByRole("link", { name: "Best of the County" }).click();
  await page.goto(`${await ballotPath(page)}/categories`);
  for (const file of readdirSync("tests/import").filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(`tests/import/${file}`, "utf8");
    const want = JSON.parse(readFileSync(`tests/import/${file.replace(/html$/, "json")}`, "utf8")) as [string, string, string[]][];
    await page.getByRole("button", { name: "Paste a list" }).click();
    await page.getByLabel("Paste the list here").evaluate((box, h) => {
      const data = new DataTransfer();
      data.setData("text/html", h);
      data.setData("text/plain", new DOMParser().parseFromString(h, "text/html").body.innerText);
      box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, html);
    const found = page.getByLabel("What we found");
    await expect(page.getByText(`We found ${want.length} categories`), file).toBeVisible();
    for (const [, category, names] of want) for (const x of [category, ...names]) await expect(found, file).toContainText(x);
    await page.getByRole("button", { name: "Close", exact: true }).click();
  }
  // Nothing was accepted, so nothing changed.
  await page.reload();
  await expect(page.getByLabel("Category", { exact: true }).first()).toHaveValue("Bakery");
  await expect(page.getByLabel("Category", { exact: true })).toHaveCount(24);
});

test("AC27, AC28: what was read can be corrected before it is used, and nothing is left out quietly", async ({ page }) => {
  await signUp(page);
  await paperOf(page, unique("Paste paper"));
  await page.getByText("Last year’s list").click();
  await page.getByRole("button", { name: "Create the ballot" }).click();
  await page.waitForURL(/\/categories/);
  const long = "The Extraordinarily Long Named Coffee Roasting Company and Community Gathering Place of Greater Zanesfield";
  const box = page.getByLabel("Paste the list here");
  await box.fill(`Best Coffee Shop\nWinner: Bean Co\nFinalists: ${long}, Java Hut\nBest Cofee Place\nWinner: Mill Coffee\nBest Pizza\nWinner: Joe’s Pizza\nFinalists: Joe’s Pizza LLC, Tony’s\nBest Parking Lot\nWinner: Nobody`);
  await page.getByRole("button", { name: "Read it", exact: true }).click();
  await expect(page.getByText("We found 4 categories and 6 names.")).toBeVisible();
  // The line that is too long for a name is shown, and can be put where it belongs.
  await page.getByRole("button", { name: "Add to Coffee Shop" }).click();
  await expect(page.getByText("Too long: Coffee Shop")).toBeVisible();
  await expect(page.getByRole("button", { name: "Use this list" })).toBeDisabled();
  await page.getByRole("button", { name: "Change Coffee Shop" }).click();
  await page.getByLabel("Names, one in each line").fill("Bean Co\nJava Hut\nZanesfield Roasters");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByText("1 name written in two ways, joined into one").click();
  await expect(page.getByText("“Joe’s Pizza LLC” is the same as “Joe’s Pizza”")).toBeVisible();
  await page.getByRole("button", { name: "Change Cofee Place" }).click();
  await page.getByLabel("Join with").selectOption({ label: "Coffee Shop" });
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Change Parking Lot" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText("We found 2 categories and 6 names.")).toBeVisible();
  await fine(page, "what was read");
  await page.getByRole("button", { name: "Use this list" }).click();
  await page.getByRole("button", { name: /^Save/ }).first().click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "4 names" }).click();
  await expect(page.getByLabel("One name per line")).toHaveValue("Bean Co\nJava Hut\nMill Coffee\nZanesfield Roasters");
});
