import { ballotPath, expect, fine, paperOf, pasteList, signIn, signUp, somebody, test, unique } from "./helpers";

const ELK = `Best Pizza
Winner: Aldo's
Finalist: Slice House

Best Coffee
Winner: Blue Door
Finalist: The Daily Cup`;

test("AC70 the call list keeps what a seller writes down, and the price list says what to say", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: new RegExp(`Best of Quillhaven ${new Date().getUTCFullYear() - 1}`) }).first().click();
  await page.getByRole("link", { name: "Call list" }).click();
  await expect(page.getByRole("heading", { name: "Whom to call" })).toBeVisible();
  // The winners are public, so the list says who won.
  await expect(page.getByText(/^First in /).first()).toBeVisible();
  await fine(page, "call list");
  await page.getByLabel("Search").fill("Garrity Auto");
  await page.getByRole("button", { name: "Show" }).click();
  const line = page.getByRole("listitem").filter({ hasText: "Garrity Auto" });
  await line.getByLabel("State").selectOption({ label: "Thinks about it" });
  await expect(line.getByText("Saved")).toBeVisible();
  const note = `Ask for Lou ${unique("n")}`;
  await line.getByLabel("Note").fill(note);
  await line.getByLabel("Note").blur();
  await expect(line.getByText("Saved")).toBeVisible();
  await page.reload();
  await expect(line.getByLabel("Note")).toHaveValue(note);
  await expect(line.getByLabel("State")).toHaveValue("maybe");
  await page.getByRole("link", { name: "Price list and what to say" }).click();
  await expect(page.getByRole("heading", { name: "What to say on the phone" })).toBeVisible();
  await expect(page.getByText(/Voting ran from/)).toBeVisible();
  await fine(page, "price list");
});

test("AC72 a name that looks like an advertiser is asked about before voting, and the choice to show it has no default", async ({ page }) => {
  await signUp(page);
  await paperOf(page, unique("Ad paper"));
  await page.getByText("An empty ballot").click();
  await page.getByRole("button", { name: "Create the ballot" }).click();
  await page.waitForURL(/\/categories/);
  const ballot = await ballotPath(page);
  await pasteList(page, ["Bakery", "Coffee"]);
  await page.goto(`${ballot}/rules`);
  const choice = page.getByRole("group", { name: /Say how many winners advertise with you\?/ });
  await expect(choice.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Save rules and dates" }).click();
  await expect(choice.getByRole("alert")).toHaveText("Choose one of the two.");
  await choice.getByText(/^Yes/).click();
  await page.getByRole("button", { name: "Save rules and dates" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByLabel("Names", { exact: true }).fill("Harbor Bakery & Cafe LLC\nPier Coffee");
  await page.getByRole("button", { name: "Store the list" }).click();
  await expect(page.getByRole("heading", { name: "Is this the same business?" })).toBeVisible();
  await fine(page, "advertisers that look alike");
  await page.getByRole("button", { name: /Harbor Bakery .* are the same/ }).click();
  await expect(page.getByRole("heading", { name: "Is this the same business?" })).toHaveCount(0);
});

test("AC73 a ballot prepared for a paper opens with its link, and becomes the paper's own", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signUp(page, { email: "admin@fairest.test", verify: true }).catch(async () => signIn(page, "admin@fairest.test", "a long test sentence"));
  await page.goto("/admin/ready");
  const paper = unique("Elk Creek Herald");
  await page.getByLabel("Paste the list here").fill(ELK);
  await page.getByRole("button", { name: "Read it", exact: true }).click();
  await page.getByRole("button", { name: "Use this list" }).click();
  await page.getByLabel("Paper", { exact: true }).fill(paper);
  await page.getByLabel("Town or area").fill("Elk Creek");
  await page.getByLabel("Where the paper published these winners").fill("https://elkcreek.example.com/best-of");
  await page.getByRole("button", { name: "Make the link" }).click();
  const link = await page.getByText(/\/ready\//).innerText();
  await fine(page, "a link for a paper");

  const editor = await somebody(browser);
  await editor.page.goto(link);
  await expect(editor.page.locator("h1")).toContainText(paper);
  await expect(editor.page.getByText("Slice House")).toBeVisible();
  await expect(editor.page.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
  await fine(editor.page, "a prepared ballot");
  await editor.page.getByRole("button", { name: "Take it over" }).click();
  await editor.page.waitForURL(/\/signup/);
  await signUp(editor.page, { path: "/signup?from=ready" });
  await expect(editor.page.getByLabel("Name of the paper or magazine")).toHaveValue(paper);
  await editor.page.getByLabel("State or province").selectOption({ label: "Ohio" });
  await editor.page.getByRole("button", { name: "Next" }).click();
  await expect(editor.page.getByLabel("Name of the ballot")).toHaveValue(/^Best of Elk Creek \d{4}$/);
  await expect(editor.page.getByText("What you prepared: your own winners")).toBeVisible();
  await editor.page.getByRole("button", { name: "Create the ballot" }).click();
  await editor.page.goto(`${await ballotPath(editor.page)}/names`);
  await expect(editor.page.getByText("Slice House").first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: paper }).getByText("Taken over")).toBeVisible();
  await editor.page.goto(link);
  await editor.page.getByRole("button", { name: "Delete this page now" }).click();
  await editor.page.getByRole("dialog").getByRole("button", { name: "Delete it" }).click();
  await editor.page.waitForURL("/");
  await editor.page.goto(link);
  await expect(editor.page.getByRole("heading", { name: "This page is gone" })).toBeVisible();
  expect(editor.problems).toEqual([]);
});
