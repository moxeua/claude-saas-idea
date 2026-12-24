import { castAndConfirm, expect, fine, OPEN, pickSome, test, unique, WON } from "./helpers";

test("AC1 and AC6: a visitor on a phone votes, reloads on the way, and gets a receipt", async ({ page }) => {
  await page.goto(OPEN);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await fine(page, "ballot");
  await page.getByRole("button", { name: "Cast my ballot" }).click();
  await expect(page.getByText(/Vote in at least 3 categories/)).toBeVisible();
  await pickSome(page, 3);
  await expect(page.getByText(/3 of 24 categories/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/3 of 24 categories/)).toBeVisible();
  await page.getByRole("button", { name: "Cast my ballot" }).click();
  await fine(page, "address");
  await page.getByRole("button", { name: "Back to the ballot" }).click();
  const email = `${unique("reader")}@example.com`;
  await castAndConfirm(page, email);
  await fine(page, "receipt");
  const receipt = await page.getByTestId("receipt").innerText();

  // The same person comes back: the choices are there and can be changed.
  await page.getByRole("button", { name: "Back to the ballot" }).click();
  await expect(page.getByText(/Voting as/)).toBeVisible();
  await expect(page.locator("fieldset").nth(0).locator("input").nth(0)).toBeChecked();
  await page.locator("fieldset").nth(0).locator("label").nth(1).click();
  await page.getByRole("button", { name: "Save my ballot" }).click();
  await expect(page.getByTestId("receipt")).toHaveText(receipt);

  // And asks what became of the vote.
  await page.goto(`${OPEN}/count`);
  await page.getByLabel(/number on your receipt/i).fill(receipt);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText(/Your vote has arrived/)).toBeVisible();
  await fine(page, "count page");
});

test("wrong and made-up input gets a kind answer", async ({ page }) => {
  await page.goto(OPEN);
  await pickSome(page, 3);
  await page.getByRole("button", { name: "Cast my ballot" }).click();
  await page.getByLabel("Your email address").fill("someone@mailinator.com");
  await page.getByRole("button", { name: "Send my code" }).click();
  await expect(page.getByRole("alert").or(page.locator("[aria-live]")).filter({ hasText: /throwaway|temporary|another address/i }).first()).toBeVisible();
  await page.getByLabel("Your email address").fill(`${unique("wrong")}@example.com`);
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("Code from the mail").fill("000000");
  await page.getByRole("button", { name: "Confirm my ballot" }).click();
  await expect(page.getByText(/That code is not right/).first()).toBeVisible();
  await fine(page, "wrong code");
});

test("AC14: the link of a shop opens the ballot at its category, with nothing ticked", async ({ page }) => {
  await page.goto(OPEN);
  await page.getByRole("link", { name: /^About/ }).nth(12).click();
  await page.waitForURL(/\/n\//);
  await fine(page, "nominee page");
  await page.getByRole("link", { name: "Vote in this category" }).click();
  await page.waitForURL(/#c-/);
  const race = page.locator(`[id="${new URL(page.url()).hash.slice(1)}"]`);
  await expect(race).toBeInViewport();
  await expect(page.locator("input[type=radio]:checked")).toHaveCount(0);
});

test("the winners read well on a phone", async ({ page }) => {
  await page.goto(WON);
  await fine(page, "ballot after the winners");
  await page.goto(`${WON}/winners`);
  await expect(page.getByText("First", { exact: true }).first()).toBeVisible();
  await fine(page, "winners");
  await page.goto(`${WON}/count`);
  await expect(page.getByRole("heading", { name: "The record", exact: true })).toBeVisible();
  await fine(page, "finished count");
});
