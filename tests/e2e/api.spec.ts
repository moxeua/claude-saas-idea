import { createCampaign, expect, signUp, test } from "./helpers";

test("check leads through the API and find them in the app", async ({ page, request }) => {
  await signUp(page);
  const campaign = await createCampaign(page);
  await page.goto("/app/settings/api");
  await page.getByLabel("What is the key for?").fill("Webinar form");
  await page.getByRole("button", { name: "Create key" }).click();
  const key = await page.getByLabel("New API key").inputValue();
  expect(key).toMatch(/^pm_/);
  const headers = { authorization: `Bearer ${key}` };

  const list = await (await request.get("/api/v1/campaigns", { headers })).json();
  expect(list.campaigns).toEqual([expect.objectContaining({ id: campaign, client: "Larkspur Software", status: "active" })]);

  const good = { email: "Maya.Kellerton@alderbrook.example ", first_name: "Maya", last_name: "Kellerton", job_title: "IT Director", company: "Alderbrook Foods", country: "USA", employees: 1200, source: "Webinar" };
  const sent = await request.post(`/api/v1/campaigns/${campaign}/check`, { headers, data: { file: "Webinar", leads: [good, { ...good, email: "j.marl@wexcombe.example", company: "Wexcombe", job_title: "Accountant" }] } });
  expect(sent.status()).toBe(200);
  const answer = await sent.json();
  expect(answer.leads.map((l: { result: string }) => l.result)).toEqual(["pass", "fail"]);
  expect(answer.leads[0].lead.email).toBe("maya.kellerton@alderbrook.example");
  expect(answer.leads[1].problems.length).toBeGreaterThan(0);

  await page.goto(answer.file.url);
  await expect(page.getByRole("link", { name: "1 Passes" })).toBeVisible();

  // Sending the same lead again marks it as a duplicate in the same file
  const again = await (await request.post(`/api/v1/campaigns/${campaign}/check`, { headers, data: { file: "Webinar", leads: [good] } })).json();
  expect(again.file.id).toBe(answer.file.id);
  expect(again.leads[0].problems[0].rule).toMatch(/duplicate/);

  const ledger = await (await request.get(`/api/v1/campaigns/${campaign}/ledger`, { headers })).json();
  expect(ledger).toMatchObject({ booked: 12, delivered: 0, billable: { amount: 0, currency: "USD" } });

  // Errors
  expect((await request.get("/api/v1/campaigns")).status()).toBe(401);
  expect((await request.get("/api/v1/campaigns", { headers: { authorization: `Bearer ${key}x` } })).status()).toBe(401);
  expect((await request.post(`/api/v1/campaigns/${campaign}/check`, { headers, data: { leads: [] } })).status()).toBe(400);
  expect((await request.post(`/api/v1/campaigns/${campaign}/check`, { headers, data: "{not json" })).status()).toBe(400);
  expect((await request.post(`/api/v1/campaigns/00000000-0000-4000-8000-000000000000/check`, { headers, data: { leads: [good] } })).status()).toBe(404);

  await page.goto("/app/settings/api");
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove key" }).click();
  await expect(page.getByText("No keys yet.")).toBeVisible();
  expect((await request.get("/api/v1/campaigns", { headers })).status()).toBe(401);
});

test("system addresses answer and are closed to strangers", async ({ request }) => {
  expect((await request.get("/api/health")).status()).toBe(200);
  expect((await request.get("/api/cron")).status()).toBe(401);
  expect((await request.get("/api/cron", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
  const run = await request.get("/api/cron", { headers: { authorization: "Bearer e2e-cron" } });
  expect(run.status()).toBe(200);
  expect((await request.post("/api/paddle", { data: { event_type: "subscription.created" } })).status()).toBeGreaterThanOrEqual(400);
  const home = await request.get("/");
  const h = home.headers();
  expect(h["content-security-policy"]).toContain("strict-dynamic");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"] ?? h["content-security-policy"]).toMatch(/DENY|frame-ancestors 'none'/);
  expect(h["referrer-policy"]).toBeTruthy();
  expect(h["x-powered-by"]).toBeUndefined();
});
