import { ballotPath, expect, fine, signIn, signUp, test } from "./helpers";

test("the desk works on a phone: every page of a ballot, and the settings", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await fine(page, "ballots");
  for (const title of [/^Best of Quillhaven 20\d\d$/, "Best of the County"]) {
    await page.goto("/app");
    await page.getByRole("link", { name: title }).first().click();
    const home = await ballotPath(page);
    for (const at of ["", "/categories", "/names", "/rules", "/voters", "/count", "/selling", "/share"]) {
      await page.goto(`${home}${at}`);
      await expect(page.locator("h1")).toHaveCount(1);
      await fine(page, `${title}${at}`);
    }
  }
  for (const at of ["/app/shops", "/app/polls/new", "/app/start", "/app/settings", "/app/settings/people", "/app/settings/billing", "/app/settings/data", "/app/settings/account"]) {
    await page.goto(at);
    await expect(page.locator("h1")).toHaveCount(1);
    await fine(page, at);
  }
});

test("AC54: the owner's desk is there for the owner and for nobody else", async ({ page }) => {
  await signIn(page);
  expect((await page.goto("/admin"))!.status()).toBe(404);
  await page.context().clearCookies();
  await signUp(page, { email: "admin@fairest.test", verify: true }).catch(async () => signIn(page, "admin@fairest.test", "a long test sentence"));
  for (const at of ["/admin", "/admin/publishers", "/admin/ballots", "/admin/support", "/admin/system"]) {
    expect((await page.goto(at))!.status(), at).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await fine(page, at);
  }
});
