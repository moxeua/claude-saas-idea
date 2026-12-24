import { ballotPath, castAndConfirm, confirmAddress, expect, fine, goPublic, linkIn, mail, openVoting, paperOf, pasteList, pickSome, signUp, somebody, test, unique } from "./helpers";

test("AC26: from sign-up to a ballot to look at in three steps, and on to real votes", async ({ page, browser }) => {
  test.setTimeout(120_000);
  // One: the account.
  const email = await signUp(page);
  // Two: the paper.
  await expect(page.getByRole("heading", { name: "Who runs the vote?" })).toBeVisible();
  await fine(page, "who runs the vote");
  await paperOf(page, unique("Elk Creek Herald"));
  // Three: the categories.
  await expect(page.getByLabel("Name of the ballot")).toHaveValue(/^Best of Elk Creek 20\d\d$/);
  await page.getByText("A small first vote").click();
  await page.getByRole("button", { name: "Create the ballot" }).click();
  const home = await ballotPath(page);
  await page.goto(home);
  await fine(page, "draft");
  const [draft] = await Promise.all([page.waitForEvent("popup").catch(() => page), page.getByRole("link", { name: "Look at the draft" }).click()]);
  await expect(draft.getByText(/Only you and your colleagues can see this page/)).toBeVisible();

  await page.goto(`${home}/categories`);
  await expect(page.getByLabel("Category", { exact: true }).first()).toHaveValue("Bakery");
  await fine(page, "categories");
  // AC28: what was pasted is only saved once it was looked at.
  await pasteList(page, ["Bakery", "Bar", "Breakfast", "Burger"]);
  await openVoting(page, home, 2);
  await fine(page, "rules");

  // Going public needs a confirmed address. It says so.
  await goPublic(page, home);
  await expect(page.getByRole("dialog").getByText(/confirm your (email )?address/i)).toBeVisible();
  await confirmAddress(page, email);
  await goPublic(page, home);
  await expect(page.getByRole("heading", { name: /Voting is open until/ })).toBeVisible();
  await fine(page, "voting is open");

  await page.goto(`${home}/share`);
  await fine(page, "share");
  const url = new URL(await page.getByLabel("Link to the ballot").inputValue());

  const reader = await somebody(browser);
  await reader.page.goto(url.pathname);
  await expect(reader.page.getByText("Harbor Bakery")).toBeVisible();
  await pickSome(reader.page, 2);
  await castAndConfirm(reader.page, `${unique("reader")}@example.com`);
  expect(reader.problems).toEqual([]);

  await page.goto(home);
  await expect(page.getByText("Confirmed or changed").locator("..")).toContainText("1");
  // The rules are locked now, and the page says why.
  await page.goto(`${home}/rules`);
  await expect(page.getByRole("button", { name: "Save rules and dates" })).toHaveCount(0);
  await page.goto(`${home}/voters`);
  await fine(page, "voters");
  const text = await page.locator("main").innerText();
  expect(text).not.toContain("Harbor Bakery");
  expect(text).toMatch(/re…@example\.com/);
});

test("AC35: a practice run is one press away, and says what was missed", async ({ page }) => {
  await signUp(page);
  await paperOf(page, unique("Weekly"), "Pine Hill");
  await page.getByText("A small first vote").click();
  await page.getByRole("button", { name: "Create the ballot" }).click();
  await page.goto(await ballotPath(page));
  await page.getByRole("button", { name: "Start a practice run" }).click();
  await page.waitForURL(/\/count/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "What a real count can never show you" })).toBeVisible();
  await expect(page.getByText("Cheats:").first()).toBeVisible();
  await fine(page, "practice count");
  await page.getByRole("button", { name: "Finish the count" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish the count" }).click();
  await expect(page.getByRole("heading", { name: "Winners", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Publish the winners" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish the winners" }).click();
  const [count] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: "Open the count page" }).click()]);
  await expect(count.getByRole("heading", { name: /How the votes/ })).toBeVisible();
});

test("AC47 and AC48: a forgotten password, a colleague who sells, and what that colleague cannot see", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = await signUp(page, { verify: true });
  await page.goto("/app/start");
  await paperOf(page, unique("Team paper"));
  await page.getByRole("button", { name: "Create the ballot" }).click();
  const home = await ballotPath(page);

  // The free plan is for one person, and says which plan is not.
  await page.goto("/app/settings/people");
  await expect(page.getByRole("link", { name: "See plans" })).toBeVisible();

  const out = await somebody(browser);
  await out.page.goto("/forgot");
  await out.page.getByLabel("Email").fill(email);
  await out.page.getByRole("button", { name: "Send the link" }).click();
  await out.page.goto(linkIn(await mail(email, "reset"), "/reset"));
  await out.page.getByLabel("New password").fill("another long sentence");
  await out.page.getByRole("button", { name: "Save password" }).click();
  await out.page.waitForURL(/\/(app|login)/);
  // The old device is signed out.
  await page.goto(home);
  await page.waitForURL(/\/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a long test sentence");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/do not match|not right|wrong/i).first()).toBeVisible();
  // Nobody else can open the ballot, not even with its address.
  const other = await somebody(browser);
  await signUp(other.page);
  await other.page.goto(home);
  await expect(other.page.getByRole("heading", { name: "This page does not exist" })).toBeVisible();
  await expect(other.page.getByText("Before readers see it")).toHaveCount(0);
});
