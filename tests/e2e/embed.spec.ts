import { castAndConfirm, expect, OPEN, pickSome, somebody, test, unique } from "./helpers";

const SECURE = `https://localhost:${Number(process.env.E2E_PORT ?? 3210) + 1}`;
const PAPER_SITE = SECURE.replace("localhost", "elkcreek.localhost");

test("AC24: a vote works inside the publisher's own page, which remembers the voter", async ({ browser }) => {
  const { page, problems } = await somebody(browser, { ignoreHTTPSErrors: true });
  await page.goto(`${PAPER_SITE}/?ballot=${OPEN.slice(1)}`);
  const frame = page.frameLocator("iframe");
  await expect(frame.getByRole("heading", { level: 1 })).toBeVisible();
  // It grows with the ballot, so there is no second scrollbar.
  await expect.poll(() => page.locator("iframe").evaluate((f) => f.clientHeight)).toBeGreaterThan(2_000);
  await pickSome(frame, 3);
  await castAndConfirm(frame, `${unique("embedded")}@example.com`);
  await page.reload();
  await expect(frame.getByText(/Voting as/)).toBeVisible();
  await expect(frame.getByText(/You can change them until closing/)).toBeVisible();
  // The cookie belongs to this one website: elsewhere nobody knows the voter.
  const cookies = (await page.context().cookies(SECURE)).filter((c) => /^(__\w+-)?fr/.test(c.name));
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every((c) => c.secure && c.httpOnly)).toBe(true);
  await page.goto(`${SECURE}${OPEN}`);
  await expect(page.getByRole("button", { name: "Cast my ballot" })).toBeVisible();
  await expect(page.getByText(/Voting as/)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("only the ballot can be shown inside another website", async ({ browser }) => {
  const { page } = await somebody(browser);
  const blocked = page.waitForEvent("console", (m) => /frame-ancestors/.test(m.text()));
  await page.setContent(`<iframe src="http://localhost:${process.env.E2E_PORT ?? 3210}/login"></iframe>`);
  await blocked;
});
