import { checkSample, createCampaign, expect, guest, signUp, test } from "./helpers";

test("test a past delivery, then start with the same spec", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Test a past delivery" }).first().click();
  await page.waitForURL("**/backtest");
  const sent: string[] = [];
  page.on("request", (r) => r.method() === "POST" && sent.push(r.postData() ?? ""));
  await page.getByRole("button", { name: "Use a sample delivery and report" }).click();
  await page.getByRole("button", { name: "Compare with the refusals" }).click();
  await expect(page.getByRole("heading", { name: /refus/i }).first()).toBeVisible();
  // Nothing from the file leaves the browser
  expect(sent.join("\n")).not.toMatch(/\.example|Quintero/);
  await page.getByRole("link", { name: /account/i }).last().click();
  await page.waitForURL("**/signup");
  await signUp(page);
  await page.goto("/app/campaigns/new");
  await page.getByRole("button", { name: "Use it" }).click();
  await expect(page.getByLabel("Smallest number of employees")).toHaveValue("200");
});

test("check a file on a phone, without an account", async ({ page }) => {
  await page.goto("/check");
  await page.getByRole("button", { name: "Use a sample file" }).click();
  await page.getByRole("button", { name: "Check the leads" }).click();
  await expect(page.getByText("20 leads checked")).toBeVisible();
  await page.goto("/tools/job-title-level");
  await page.getByLabel("Job titles, one per line").fill("Chief Information Officer\nOffice Lead");
  await expect(page.getByRole("cell", { name: "C-level" })).toBeVisible();
  await expect(page.getByText("2 titles, 1 unclear")).toBeVisible();
});

test("a client reviews a delivery on a phone", async ({ page, browser }) => {
  await signUp(page);
  await createCampaign(page);
  await checkSample(page);
  await page.getByRole("link", { name: "Deliver 10 leads" }).click();
  await page.getByLabel("Send the link to").fill("buyer@larkspur.example");
  await page.getByRole("button", { name: "Send to the client" }).click();
  const link = await page.getByLabel("Link to the client page").inputValue();
  const client = await guest(browser);
  await client.page.setViewportSize({ width: 390, height: 844 });
  await client.page.goto(link);
  await client.page.getByRole("button", { name: /^Refuse \w+ / }).first().click();
  await client.page.getByRole("combobox", { name: /^Reason to refuse/ }).selectOption({ index: 1 });
  await client.page.getByRole("button", { name: "Send decision" }).click();
  // On phones the name is asked for when it is needed
  await expect(client.page.getByText(/Enter your name/)).toBeVisible();
  await client.page.getByLabel("Your name").fill("Casey Holt");
  await client.page.getByRole("button", { name: "Send decision" }).click();
  await expect(client.page.getByText("9 accepted, 1 refused.").first()).toBeVisible();
  expect(client.problems).toEqual([]);
  await client.context.close();
});
