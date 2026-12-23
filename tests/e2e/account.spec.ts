import { expect, guest, linkIn, mail, PASSWORD, signUp, test, unique } from "./helpers";

test("sign out, wrong password, forgotten password, new password", async ({ page }) => {
  const { email } = await signUp(page, { verify: false });
  await expect(page.getByText("Confirm your email")).toBeVisible();
  await page.locator("summary").filter({ hasText: "Fernhill Media" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/app/clients");
  await expect(page).toHaveURL(/\/login\?next=/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText("not right");
  await expect(page.getByLabel("Email")).toHaveValue(email);

  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByText("the email is on its way")).toBeVisible();
  const link = linkIn(await mail(email, "reset"), "/reset");
  await page.goto(link);
  await page.getByLabel("New password").fill("another long sentence");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL("**/app");

  // The link works once
  await page.goto(link);
  await page.getByLabel("New password").fill("a third long sentence");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();
});

test("an address that already has an account gets an email instead of an answer on the page", async ({ page, browser }) => {
  const { email } = await signUp(page, { verify: false });
  const other = await guest(browser);
  await other.page.goto("/signup");
  await other.page.getByLabel("Your name").fill("Someone Else");
  await other.page.getByLabel("Company").fill("Elsewhere");
  await other.page.getByLabel("Work email").fill(email);
  await other.page.getByLabel("Password").fill("a different password");
  await other.page.getByRole("button", { name: "Create account" }).click();
  await expect(other.page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();
  await expect(other.page).toHaveURL(/signup/);
  await other.context.close();
});

test("change the password and delete the account", async ({ page }) => {
  const { email, company } = await signUp(page);
  await page.goto("/app/settings/account");
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel("New password").fill("a brand new sentence");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password is changed")).toBeVisible();

  // The only owner has to delete the workspace first
  await page.getByLabel("Your password").fill("a brand new sentence");
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /owner/ })).toBeVisible();
  await page.goto("/app/settings");
  await page.getByLabel(`Type ${company} to confirm`).fill("Something else");
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();
  await page.getByLabel(`Type ${company} to confirm`).fill(company);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.waitForURL("**/app/new-workspace");
  await page.getByText("Delete your account").click();
  await page.getByLabel("Your password").fill("a brand new sentence");
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect(page).not.toHaveURL(/\/app/);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a brand new sentence");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText("not right");
});

test("a message to support reaches the admin", async ({ page, browser }) => {
  const from = `${unique("asker")}@passmuster.test`;
  await page.goto("/support?topic=abuse");
  await expect(page.getByLabel("What is it about?")).toHaveValue("Report abuse");
  await page.getByLabel("Your email").fill(from);
  await page.getByLabel("Message").fill("Somebody sent me a delivery that I did not ask for.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("We got your message")).toBeVisible();

  // Only the operator can open the admin pages
  await signUp(page);
  await page.goto("/admin/support");
  await expect(page.getByRole("heading", { name: "This page does not exist" })).toBeVisible();
  const operator = await guest(browser);
  await signUp(operator.page, { email: "admin@passmuster.test", company: "Passmuster" });
  await operator.page.goto("/admin/support");
  await expect(operator.page.getByText(from).first()).toBeVisible();
  for (const path of ["/admin", "/admin/workspaces", "/admin/system"]) {
    await operator.page.goto(path);
    await expect(operator.page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(operator.problems).toEqual([]);
  await operator.context.close();
});
