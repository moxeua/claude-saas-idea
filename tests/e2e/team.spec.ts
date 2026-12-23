import { checkSample, createCampaign, expect, guest, linkIn, mail, PASSWORD, signUp, test, unique } from "./helpers";

test("invite a colleague, who can work but not manage", async ({ page, browser }) => {
  await signUp(page, { company: "Harrow Leads" });
  const campaign = await createCampaign(page);
  const email = `${unique("mate")}@passmuster.test`;
  await page.goto("/app/settings/people");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("Invitation sent")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  const mate = await guest(browser);
  const link = linkIn(await mail(email, "invite"), "/invite/");
  await mate.page.goto(link);
  await expect(mate.page.getByRole("heading", { name: "Join Harrow Leads" })).toBeVisible();
  await mate.page.getByLabel("Your name").fill("Mika Sorrel");
  await mate.page.getByLabel("Password").fill(PASSWORD);
  await mate.page.getByRole("button", { name: "Create account and join" }).click();
  await mate.page.waitForURL("**/app");
  await expect(mate.page.getByText("Cloud security report")).toBeVisible();

  await mate.page.goto("/app/settings");
  await expect(mate.page.getByText("Only owners and admins can change these settings.")).toBeVisible();
  await expect(mate.page.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await mate.page.goto("/app/settings/api");
  await expect(mate.page.getByRole("button", { name: "Create key" })).toHaveCount(0);
  await mate.page.goto(`/app/campaigns/${campaign}`);
  await checkSample(mate.page);

  // Removing the colleague ends the access at once
  await page.reload();
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Mika Sorrel")).toHaveCount(0);
  await mate.page.goto(`/app/campaigns/${campaign}`);
  await expect(mate.page.getByText("Cloud security report")).toHaveCount(0);
  await mate.page.goto(link);
  await expect(mate.page.getByRole("heading", { name: "This invitation has expired" })).toBeVisible();
  expect(mate.problems).toEqual([]);
  await mate.context.close();
});

test("another customer cannot open anything by its address", async ({ page, browser }) => {
  await signUp(page);
  const campaign = await createCampaign(page);
  const file = await checkSample(page);
  const stranger = await guest(browser);
  await signUp(stranger.page, { company: "Stranger Media" });
  for (const path of [`/app/campaigns/${campaign}`, `/app/campaigns/${campaign}/edit`, `/app/campaigns/${campaign}/refusals`, file, `${file}/deliver`]) {
    await stranger.page.goto(path);
    await expect(stranger.page.getByRole("heading", { name: "This page does not exist" }), path).toBeVisible();
    await expect(stranger.page.getByText("Larkspur")).toHaveCount(0);
  }
  for (const path of [`${file}/download`, `/app/campaigns/${campaign}/statement`]) expect((await stranger.page.request.get(path)).status(), path).toBe(404);
  await stranger.context.close();

  const nobody = await guest(browser);
  await nobody.page.goto(file);
  await expect(nobody.page).toHaveURL(/\/login/);
  await nobody.page.goto("/d/this-link-does-not-exist-at-all-0000000000000");
  await expect(nobody.page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(nobody.page.getByText("Larkspur")).toHaveCount(0);
  await nobody.context.close();
});

test("erase a person on request", async ({ page }) => {
  await signUp(page);
  await createCampaign(page);
  const file = await checkSample(page);
  const someone = (await page.getByText(/@[\w.-]+\.example/).first().textContent())!.trim();
  await page.goto("/app/settings/data");
  await page.getByLabel("Email address").fill(someone);
  await page.getByRole("button", { name: "Erase this person" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Erase" }).click();
  await expect(page.getByText(/Removed from \d lead/)).toBeVisible();
  await expect(page.getByText("The address is on the do-not-send list.")).toBeVisible();
  for (const tab of ["pass", "check", "fail"]) {
    await page.goto(`${file}?show=${tab}`);
    await expect(page.getByText(someone)).toHaveCount(0);
  }
  await page.goto("/app/settings/data");
  await expect(page.getByRole("table")).not.toContainText(someone);
});
