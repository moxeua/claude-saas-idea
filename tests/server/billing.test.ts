import { createHmac, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { entitlement } from "@/lib/plans";
import { database } from "@/server/db/client";
import { billingEvents, supportMessages, workspaces } from "@/server/db/schema";
import { resetEnvForTests } from "@/server/env";
import { billingConnected, billingReference, changePlan, checkoutFor, askRefund, handleWebhook, portalLinks, previewPlanChange, refundState, signatureValid } from "@/server/services/billing";
import { deleteWorkspace } from "@/server/services/workspaces";
import { finishCount } from "@/server/services/count";
import { getBallot, publishWinners } from "@/server/services/ballots";
import { close, DAY, mailTo, openBallot, person } from "./helpers";
import { reported } from "./request";

const SECRET = "pdl_ntfset_test";
const sign = (body: string, ts: number, secret = SECRET) => `ts=${ts};h1=${createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex")}`;
const load = async (id: string) => (await (await database()).select().from(workspaces).where(eq(workspaces.id, id)))[0]!;

beforeAll(() => {
  Object.assign(process.env, { PADDLE_API_KEY: "test-key", PADDLE_CLIENT_TOKEN: "test_token", PADDLE_WEBHOOK_SECRET: SECRET });
  for (const p of ["TOWN", "CITY", "COUNTY"]) for (const i of ["MONTH", "YEAR"]) process.env[`PADDLE_PRICE_${p}_${i}`] = `pri_${p}_${i}`.toLowerCase();
  resetEnvForTests();
});
afterEach(() => vi.unstubAllGlobals());

interface Over {
  type?: string;
  at?: string;
  status?: string;
  price?: string;
  sub?: string;
  reference?: string | null;
  scheduled?: { action: string; effective_at: string } | null;
  canceledAt?: string | null;
  id?: string;
}
function event(workspaceId: string, o: Over = {}) {
  const sub = o.sub ?? `sub_${workspaceId}`;
  return JSON.stringify({
    event_id: o.id ?? `evt_${randomUUID()}`,
    event_type: o.type ?? "subscription.updated",
    occurred_at: o.at ?? "2026-12-01T10:00:00.000Z",
    notification_id: "ntf_1",
    data: {
      id: sub,
      status: o.status ?? "active",
      customer_id: `ctm_${workspaceId}`,
      custom_data: o.reference === null ? null : { reference: o.reference ?? billingReference(workspaceId) },
      current_billing_period: o.status === "canceled" ? null : { starts_at: "2026-12-01T10:00:00Z", ends_at: "2099-01-01T10:00:00Z" },
      canceled_at: o.canceledAt ?? null,
      scheduled_change: o.scheduled ?? null,
      items: [{ status: "active", quantity: 1, price: { id: o.price ?? "pri_city_month", product_id: "pro_1" } }],
    },
  });
}

describe("webhook signature", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  const ts = now.getTime() / 1000;
  it("accepts the right signature, also next to an old one during a secret change", () => {
    expect(signatureValid(sign("{}", ts), "{}", SECRET, now)).toBe(true);
    expect(signatureValid(`${sign("{}", ts, "old")};${sign("{}", ts).split(";")[1]}`, "{}", SECRET, now)).toBe(true);
  });
  it.each([
    ["changed body", sign("{}", ts), "{ }"],
    ["wrong secret", sign("{}", ts, "other"), "{}"],
    ["old message", sign("{}", ts - 3600), "{}"],
    ["no header", null, "{}"],
    ["no signature", `ts=${ts}`, "{}"],
    ["nonsense", "a;b=c", "{}"],
  ])("refuses: %s", (_, header, body) => expect(signatureValid(header, body, SECRET, now)).toBe(false));
});

describe("AC50 plans follow the signed webhook", () => {
  it("starts a plan, ignores the same event twice and one that is older", async () => {
    const p = await person("Abe");
    const first = event(p.workspaceId, { type: "subscription.created", at: "2026-12-01T10:00:00Z", price: "pri_town_month" });
    expect(await handleWebhook(first)).toEqual({ outcome: "applied" });
    expect(await handleWebhook(first)).toEqual({ outcome: "already handled" });
    expect(await handleWebhook(event(p.workspaceId, { at: "2026-12-03T10:00:00Z", price: "pri_city_year", reference: null }))).toEqual({ outcome: "applied" });
    expect(await handleWebhook(event(p.workspaceId, { at: "2026-12-02T10:00:00Z", status: "past_due", price: "pri_town_month" }))).toEqual({ outcome: "older than what we have" });
    const w = await load(p.workspaceId);
    expect(w).toMatchObject({ plan: "city", billingInterval: "year", billingStatus: "active" });
    expect(entitlement(w)).toMatchObject({ reason: "paid", plan: { voters: 60_000 } });
    // The clock for money back starts with the first payment and is not moved by a change.
    expect(w.firstPaidAt).toEqual(new Date("2026-12-01T10:00:00Z"));
  });
  it("keeps the plan while a payment is retried and tells the owner once", async () => {
    const p = await person("Bea");
    await handleWebhook(event(p.workspaceId));
    for (const at of ["2026-12-05T10:00:00Z", "2026-12-06T10:00:00Z"]) await handleWebhook(event(p.workspaceId, { status: "past_due", at }));
    expect(entitlement(await load(p.workspaceId)).plan.id).toBe("city");
    expect(await mailTo(p.email, "paymentFailed")).toHaveLength(1);
  });
  it("lets a canceled plan run to its end, then returns to Free", async () => {
    const p = await person("Cal");
    await handleWebhook(event(p.workspaceId));
    await expect(deleteWorkspace(p.actor, "Cal")).rejects.toThrow("Cancel the subscription");
    await handleWebhook(event(p.workspaceId, { at: "2026-12-05T10:00:00Z", scheduled: { action: "cancel", effective_at: "2099-01-01T10:00:00Z" } }));
    let w = await load(p.workspaceId);
    expect(entitlement(w).reason).toBe("paid");
    expect(w.cancelsAt).not.toBeNull();
    await handleWebhook(event(p.workspaceId, { at: "2026-12-06T10:00:00Z", status: "canceled", canceledAt: "2026-12-06T10:00:00Z" }));
    w = await load(p.workspaceId);
    expect(entitlement(w).plan.id).toBe("free");
    expect(await mailTo(p.email, "canceled")).toHaveLength(1);
    await handleWebhook(event(p.workspaceId, { at: "2026-12-08T10:00:00Z", sub: "sub_new", price: "pri_county_month" }));
    expect(await load(p.workspaceId)).toMatchObject({ plan: "county", billingStatus: "active", paddleSubscriptionId: "sub_new" });
  });
  it("does not trust a reference it did not sign, an unknown price or a second subscription", async () => {
    const p = await person("Deb");
    const [id] = billingReference(p.workspaceId).split(".");
    expect(await handleWebhook(event(p.workspaceId, { reference: `${id}.forged` }))).toEqual({ outcome: "no workspace" });
    expect(await handleWebhook(event(p.workspaceId, { price: "pri_other" }))).toEqual({ outcome: "unknown price" });
    expect((await load(p.workspaceId)).billingStatus).toBe("none");
    await handleWebhook(event(p.workspaceId));
    expect(await handleWebhook(event(p.workspaceId, { sub: "sub_two", at: "2026-12-09T10:00:00Z" }))).toEqual({ outcome: "second subscription" });
    reported("no workspace", "unknown price", "second subscription");
    expect(await handleWebhook(event(p.workspaceId, { type: "transaction.completed" }))).toEqual({ outcome: "not used" });
    expect((await (await database()).select().from(billingEvents)).length).toBeGreaterThan(5);
  });
  it("opens a checkout only when there is no subscription yet", async () => {
    const p = await person("Eva");
    expect(billingConnected()).toBe(true);
    expect(await checkoutFor(p.actor, p.email, { plan: "town", interval: "year" })).toMatchObject({ priceId: "pri_town_year", sandbox: true });
    await expect(checkoutFor(p.actor, p.email, { plan: "free", interval: "year" })).rejects.toThrow();
    await handleWebhook(event(p.workspaceId));
    await expect(checkoutFor(p.actor, p.email, { plan: "town", interval: "year" })).rejects.toThrow("already has a plan");
  });
  it("shows the price of a change before making it, and changes the plan at Paddle", async () => {
    const p = await person("Flo");
    await handleWebhook(event(p.workspaceId, { price: "pri_town_month" }));
    const calls: [string, RequestInit][] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      if (url.endsWith("/preview")) return Response.json({ data: { currency_code: "USD", update_summary: { result: { action: "charge", amount: "4512", currency_code: "USD" } } } });
      if (url.endsWith("/portal-sessions")) return Response.json({ data: { urls: { general: { overview: "https://portal.test/o" }, subscriptions: [{ id: `sub_${p.workspaceId}`, cancel_subscription: "https://portal.test/c", update_subscription_payment_method: "https://portal.test/p" }] } } });
      return Response.json({ data: JSON.parse(event(p.workspaceId, { price: "pri_city_month" })).data });
    });
    expect(await previewPlanChange(p.actor, { plan: "city", interval: "month" })).toEqual({ action: "charge", cents: 4512, currency: "USD", when: "now" });
    await changePlan(p.actor, { plan: "city", interval: "month" });
    expect(await load(p.workspaceId)).toMatchObject({ plan: "city" });
    expect(calls[1]![0]).toBe(`https://sandbox-api.paddle.com/subscriptions/sub_${p.workspaceId}`);
    expect(JSON.parse(String(calls[1]![1].body))).toEqual({ items: [{ price_id: "pri_city_month", quantity: 1 }], proration_billing_mode: "prorated_immediately", on_payment_failure: "prevent_change" });
    expect(await portalLinks(p.actor)).toEqual({ overview: "https://portal.test/o", cancel: "https://portal.test/c", card: "https://portal.test/p" });
    await expect(changePlan(p.actor, { plan: "city", interval: "month" })).rejects.toThrow("already have");
    vi.stubGlobal("fetch", async () => new Response("no", { status: 400 }));
    await expect(changePlan(p.actor, { plan: "town", interval: "month" })).rejects.toThrow("Nothing was charged");
    reported("Paddle 400");
    expect(await load(p.workspaceId)).toMatchObject({ plan: "city" });
  });
});

describe("money back", () => {
  it("is open for 30 days, unless winners went up on the plan", async () => {
    const p = await person("Gus");
    expect((await refundState(p.workspaceId)).open).toBe(false);
    await expect(askRefund(p.actor, p.email, "")).rejects.toThrow("no payment");
    await handleWebhook(event(p.workspaceId, { at: new Date(Date.now() - 5 * DAY).toISOString() }));
    expect((await refundState(p.workspaceId)).open).toBe(true);
    expect((await refundState(p.workspaceId, new Date(Date.now() + 26 * DAY))).open).toBe(false);
    await askRefund(p.actor, p.email, "Not for us");
    expect((await (await database()).select().from(supportMessages).where(eq(supportMessages.workspaceId, p.workspaceId)))[0]!.message).toContain("Not for us");
    const { id, publication } = await openBallot(p.actor);
    await finishCount(p.actor, await close(p.actor, id));
    await publishWinners(p.actor, (await getBallot(p.workspaceId, id)).ballot, publication);
    expect(await refundState(p.workspaceId)).toMatchObject({ open: false, why: "Winners were published on this plan." });
  });
});
