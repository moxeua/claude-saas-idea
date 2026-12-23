import { readFileSync } from "node:fs";
import { readFile } from "../../src/engine/files";
import { checkSample, copies, createCampaign, expect, guest, linkIn, mail, openCopy, signUp, test, unique, upload } from "./helpers";

test("a campaign from the order to the statement", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const buyer = `${unique("buyer")}@larkspur.example`;
  const seller = await signUp(page);
  await expect(page.getByRole("heading", { name: "Set up your first campaign" })).toBeVisible();
  const campaign = await createCampaign(page);

  // Check
  await checkSample(page);
  const tabs = copies(page);
  await expect(tabs.getByRole("link", { name: "10 Passes" })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "2 Needs a look" })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "8 Fails" })).toBeVisible();

  // Correct a value
  await openCopy(page, /Fails/);
  await page.getByRole("listitem").filter({ hasText: "Paula Quintero" }).getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Email", { exact: true }).fill("paula.quintero@pennard.example");
  await page.getByRole("button", { name: "Save and check again" }).click();
  await expect(tabs.getByRole("link", { name: "11 Passes" })).toBeVisible();

  // Let one through with a reason
  await openCopy(page, /Needs a look/);
  await page.getByRole("checkbox", { name: /^Choose (?!all)/ }).first().check();
  await page.getByPlaceholder("Client agreed by email on Tuesday").fill("Agreed on the call");
  await page.getByRole("button", { name: "Let 1 through" }).click();
  await expect(tabs.getByRole("link", { name: "12 Passes" })).toBeVisible();

  // Deliver
  await page.getByRole("link", { name: "Deliver 12 leads" }).click();
  await page.getByLabel("Send the link to").fill(buyer);
  await page.getByLabel("Message").fill("Hello, this is the first delivery.");
  await page.getByLabel("Passcode").fill("harbour-42");
  await page.getByRole("button", { name: "Send to the client" }).click();
  await expect(page.getByRole("heading", { name: "Delivery 1, 12 leads" })).toBeVisible();
  const link = await page.getByLabel("Link to the client page").inputValue();
  expect(linkIn(await mail(buyer, "delivery"), "/d/")).toBe(link);

  // The sender sees the page, but cannot decide
  await page.goto(link);
  await page.getByLabel("Passcode").fill("harbour-42");
  await page.getByRole("button", { name: "Open the delivery" }).click();
  await expect(page.getByText("This is the page your client sees")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Refuse/ })).toHaveCount(0);

  // The client reviews
  const client = await guest(browser);
  await client.page.goto(link);
  await client.page.getByLabel("Passcode").fill("wrong-code");
  await client.page.getByRole("button", { name: "Open the delivery" }).click();
  await expect(client.page.getByText("That is not the passcode")).toBeVisible();
  await client.page.getByLabel("Passcode").fill("harbour-42");
  await client.page.getByRole("button", { name: "Open the delivery" }).click();
  await expect(client.page.getByRole("heading", { name: "12 leads for Cloud security report" })).toBeVisible();
  const [file] = await Promise.all([client.page.waitForEvent("download"), client.page.getByRole("link", { name: "Download Excel file" }).click()]);
  const sheet = readFile(file.suggestedFilename(), new Uint8Array(readFileSync(await file.path())))[0]!;
  expect(sheet.rows).toHaveLength(13);

  await client.page.getByRole("button", { name: "Refuse Maya Kellerton" }).click();
  await client.page.getByRole("button", { name: "Refuse Jon Abernash" }).click();
  await client.page.getByLabel("Your name").fill("Casey Holt");
  await client.page.getByRole("button", { name: "Send decision" }).click();
  await expect(client.page.getByText(/Choose a reason for/)).toBeVisible();
  await client.page.getByLabel("Reason to refuse Maya Kellerton").selectOption("wrong_title");
  await client.page.getByLabel("Reason to refuse Jon Abernash").selectOption("left_company");
  await client.page.getByLabel("Note about Jon Abernash").fill("Left in October");
  await client.page.getByRole("button", { name: "Send decision" }).click();
  await expect(client.page.getByText("10 accepted, 2 refused.").first()).toBeVisible();
  expect(client.problems).toEqual([]);
  await client.context.close();
  await mail(seller.email, "reviewed");

  // The seller answers
  await page.goto(`/app/campaigns/${campaign}/refusals`);
  const maya = page.getByRole("listitem").filter({ hasText: "Maya Kellerton" });
  await expect(maya.getByText("The lead meets the spec")).toBeVisible();
  await maya.getByRole("button", { name: "Dispute" }).click();
  await maya.getByLabel("What do you tell the client?").fill("IT Director is a director in IT.");
  await maya.getByRole("button", { name: "Save dispute" }).click();
  await expect(maya).toHaveCount(0);
  const jon = page.getByRole("listitem").filter({ hasText: "Jon Abernash" });
  await jon.getByRole("button", { name: "Agree and replace" }).click();
  await expect(jon).toHaveCount(0);
  await page.goto(`/app/campaigns/${campaign}`);
  await expect(page.getByText("$450", { exact: true })).toBeVisible();
  await expect(page.locator("div", { has: page.getByText("Replacements owed", { exact: true }) }).last()).toContainText("1");

  // The replacement goes out another way, and the client's report comes back as a file
  await upload(
    page,
    "Replacements.csv",
    `First Name,Last Name,Job Title,Company,Email,Country,Employees
Alma,Risbury,IT Director,Tarn Foods,alma.risbury@tarnfoods.example,United States,900
Dev,Morrowind,Security Manager,Umberfield,dev.morrowind@umberfield.example,United States,1200
Maya,Kellerton,IT Director,Alderbrook Foods,maya.kellerton@alderbrook.example,United States,3000`,
  );
  await page.getByRole("button", { name: "Check 3 leads" }).click();
  await page.waitForURL(/\/app\/files\//);
  await expect(copies(page).getByRole("link", { name: "2 Passes" })).toBeVisible();
  await expect(copies(page).getByRole("link", { name: "1 Fails" })).toBeVisible();
  await page.getByRole("link", { name: "Deliver 2 leads" }).click();
  await page.getByText("Another way", { exact: true }).click();
  await page.getByLabel("How many").fill("2");
  await expect(page.getByLabel("Of these, replacements")).toHaveValue("1");
  await page.getByRole("button", { name: "Record the delivery" }).click();
  await expect(page.getByRole("heading", { name: "Delivery 2, 2 leads" })).toBeVisible();
  await page.getByRole("link", { name: "Upload a rejection report" }).click();
  await upload(page, "rejected.csv", "Email,Reason\ndev.morrowind@umberfield.example,Hard bounce\nnobody@nowhere.example,Duplicate\n");
  await page.getByRole("button", { name: "Mark 2 as refused" }).click();
  await expect(page.getByText("1 lead marked as refused")).toBeVisible();
  await expect(page.getByText(/nobody@nowhere.example/)).toBeVisible();

  const [statement] = await Promise.all([page.waitForEvent("download"), page.goto(`/app/campaigns/${campaign}/statement`).catch(() => {})]);
  const table = readFile(statement.suggestedFilename(), new Uint8Array(readFileSync(await statement.path())))[0]!.rows;
  const text = table.map((r) => r.join("|")).join("\n");
  expect(text).toContain("IT Director is a director in IT.");
  expect(text).toContain("Agreed, replace");
});
