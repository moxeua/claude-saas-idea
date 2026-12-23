import "server-only";
import { createHmac } from "node:crypto";
import { and, count, eq, gt, isNull, lte, or } from "drizzle-orm";
import { z } from "zod";
import { longDate } from "@/lib/dates";
import { PAID_PLANS, PLANS, REFUND_DAYS, type Interval, type PaidPlan, type PlanId } from "@/lib/plans";
import { sameText } from "../crypto";
import { database, withWorkspace } from "../db/client";
import { ballots, billingEvents, orders, workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { Problem, report } from "../errors";
import { track } from "../events";
import { askSupport } from "./support";
import { ownerEmails } from "./usage";
import { audit, type Actor } from "./workspaces";

function prices(): { plan: PaidPlan; interval: Interval; id: string | undefined }[] {
  const e = env();
  return [
    { plan: "town", interval: "month", id: e.PADDLE_PRICE_TOWN_MONTH },
    { plan: "town", interval: "year", id: e.PADDLE_PRICE_TOWN_YEAR },
    { plan: "city", interval: "month", id: e.PADDLE_PRICE_CITY_MONTH },
    { plan: "city", interval: "year", id: e.PADDLE_PRICE_CITY_YEAR },
    { plan: "county", interval: "month", id: e.PADDLE_PRICE_COUNTY_MONTH },
    { plan: "county", interval: "year", id: e.PADDLE_PRICE_COUNTY_YEAR },
  ];
}

/** True once every setting that a purchase needs is there. Until then the app says so and sells nothing. */
export function billingConnected(): boolean {
  const e = env();
  return Boolean(e.PADDLE_API_KEY && e.PADDLE_CLIENT_TOKEN && e.PADDLE_WEBHOOK_SECRET && prices().every((p) => p.id));
}
const priceId = (plan: PaidPlan, interval: Interval) => prices().find((p) => p.plan === plan && p.interval === interval)?.id;

// ---- Checkout ----

const choice = z.object({ plan: z.enum(PAID_PLANS), interval: z.enum(["month", "year"]) });

/** Signed, so a purchase can only be tied to the workspace that started it. */
export function billingReference(workspaceId: string): string {
  return `${workspaceId}.${createHmac("sha256", env().PADDLE_WEBHOOK_SECRET ?? "unset").update(`workspace:${workspaceId}`).digest("base64url")}`;
}
function readReference(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.split(".")[0]!;
  return sameText(value, billingReference(id)) ? id : null;
}

export async function checkoutFor(actor: Actor, email: string, input: { plan: string; interval: string }) {
  const c = choice.parse(input);
  if (!billingConnected()) throw new Problem("Paid plans are not on sale yet.", "conflict");
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  if (w!.paddleSubscriptionId && w!.billingStatus !== "canceled") throw new Problem("This account already has a plan. Change the plan instead.", "conflict");
  await track("checkout_opened", actor, c);
  return { priceId: priceId(c.plan, c.interval)!, reference: billingReference(actor.workspaceId), email, token: env().PADDLE_CLIENT_TOKEN!, sandbox: env().PADDLE_ENV === "sandbox", successUrl: `${env().APP_URL}/app/settings/billing?paid=1` };
}

// ---- Paddle API ----

async function paddle<T>(method: "POST" | "PATCH", path: string, body: unknown): Promise<T> {
  const e = env();
  if (!e.PADDLE_API_KEY) throw new Problem("Paid plans are not on sale yet.", "conflict");
  const base = e.PADDLE_ENV === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
  let res: Response;
  try {
    res = await fetch(base + path, { method, headers: { authorization: `Bearer ${e.PADDLE_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    await report(error, "paddle");
    throw new Problem("Our payment partner did not answer. Nothing was changed. Try again in a minute.", "conflict");
  }
  if (!res.ok) {
    await report(new Error(`Paddle ${res.status}: ${(await res.text()).slice(0, 300)}`), "paddle");
    throw new Problem("Our payment partner refused the change. Nothing was charged. Write to support if this continues.", "conflict");
  }
  return ((await res.json()) as { data: T }).data;
}

/** One-time links to Paddle's own pages for cards, invoices and cancelling. */
export async function portalLinks(actor: Actor): Promise<{ overview: string; cancel: string | null; card: string | null }> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  if (!w?.paddleCustomerId) throw new Problem("There is no subscription to manage.", "not_found");
  const data = await paddle<{ urls: { general: { overview: string }; subscriptions: { id: string; cancel_subscription: string; update_subscription_payment_method: string }[] } }>("POST", `/customers/${w.paddleCustomerId}/portal-sessions`, { subscription_ids: w.paddleSubscriptionId ? [w.paddleSubscriptionId] : [] });
  const sub = data.urls.subscriptions.find((s) => s.id === w.paddleSubscriptionId);
  return { overview: data.urls.general.overview, cancel: sub?.cancel_subscription ?? null, card: sub?.update_subscription_payment_method ?? null };
}

async function change(actor: Actor, input: { plan: string; interval: string }) {
  const c = choice.parse(input);
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  if (!w?.paddleSubscriptionId || w.billingStatus !== "active") throw new Problem("There is no active subscription to change.", "conflict");
  if (w.plan === c.plan && w.billingInterval === c.interval) throw new Problem("That is the plan you already have.");
  const amount = (plan: PlanId, interval: Interval | null) => (interval === "year" ? PLANS[plan].yearly / 12 : PLANS[plan].monthly);
  const up = c.interval === "year" && w.billingInterval === "month" ? true : amount(c.plan, c.interval) >= amount(w.plan, w.billingInterval);
  return { c, path: `/subscriptions/${w.paddleSubscriptionId}`, body: { items: [{ price_id: priceId(c.plan, c.interval), quantity: 1 }], proration_billing_mode: up ? "prorated_immediately" : "prorated_next_billing_period", on_payment_failure: "prevent_change" } };
}

/** What Paddle would charge or credit for a change, before anything happens. */
export async function previewPlanChange(actor: Actor, input: { plan: string; interval: string }): Promise<{ action: "charge" | "credit" | "none"; cents: number; currency: string; when: "now" | "next" }> {
  const { path, body } = await change(actor, input);
  const data = await paddle<{ currency_code: string; update_summary: { result: { action: "charge" | "credit"; amount: string; currency_code: string } } | null }>("PATCH", `${path}/preview`, body);
  const r = data.update_summary?.result;
  const cents = Math.abs(Number(r?.amount ?? 0));
  return { action: r && cents ? r.action : "none", cents, currency: r?.currency_code ?? data.currency_code, when: body.proration_billing_mode === "prorated_immediately" ? "now" : "next" };
}
export async function changePlan(actor: Actor, input: { plan: string; interval: string }): Promise<void> {
  const { c, path, body } = await change(actor, input);
  const data = await paddle<SubscriptionData>("PATCH", path, body);
  // The webhook says the same a moment later. Applying it now saves the person from waiting.
  await applySubscription(actor.workspaceId, data, new Date());
  await audit(actor, "Changed the plan", `${PLANS[c.plan].name}, per ${c.interval}`);
}

// ---- Webhook ----

/** Paddle signs "timestamp:body". The body has to be the exact bytes that arrived. */
export function signatureValid(header: string | null, body: string, secret: string, now = new Date()): boolean {
  if (!header) return false;
  const parts = header.split(";").map((p) => p.trim().split("=") as [string, string | undefined]);
  const ts = parts.find(([k]) => k === "ts")?.[1];
  if (!ts || !/^\d+$/.test(ts) || Math.abs(now.getTime() / 1000 - Number(ts)) > 300) return false;
  const good = createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
  return parts.some(([k, v]) => k === "h1" && v !== undefined && sameText(v, good));
}

const subscriptionSchema = z.object({
  id: z.string(),
  status: z.enum(["active", "trialing", "past_due", "paused", "canceled"]),
  customer_id: z.string(),
  custom_data: z.record(z.string(), z.unknown()).nullish(),
  current_billing_period: z.object({ ends_at: z.string() }).nullish(),
  canceled_at: z.string().nullish(),
  scheduled_change: z.object({ action: z.string(), effective_at: z.string() }).nullish(),
  items: z.array(z.object({ price: z.object({ id: z.string() }) })).min(1),
});
type SubscriptionData = z.infer<typeof subscriptionSchema>;

const eventSchema = z.object({ event_id: z.string().min(1).max(100), event_type: z.string().max(100), occurred_at: z.string(), data: z.unknown() });

/** Handles one delivery of a webhook. Safe to call twice with the same event and in any order. */
export async function handleWebhook(body: string): Promise<{ outcome: string }> {
  const event = eventSchema.parse(JSON.parse(body));
  const occurredAt = new Date(event.occurred_at);
  const db = await database();
  const [seen] = await db.select({ outcome: billingEvents.outcome }).from(billingEvents).where(eq(billingEvents.id, event.event_id));
  if (seen) return { outcome: "already handled" };
  let outcome = "not used";
  let workspaceId: string | null = null;
  if (event.event_type.startsWith("subscription.")) {
    const data = subscriptionSchema.parse(event.data);
    const [bySubscription] = await db.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.paddleSubscriptionId, data.id));
    workspaceId = bySubscription?.id ?? readReference(data.custom_data?.reference);
    outcome = workspaceId ? await applySubscription(workspaceId, data, occurredAt) : "no workspace";
    if (outcome === "no workspace" || outcome === "unknown price" || outcome === "second subscription") await report(new Error(`Billing event ${event.event_id}: ${outcome}`), "billing");
  }
  const known = workspaceId ? (await db.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.id, workspaceId))).length > 0 : false;
  await db.insert(billingEvents).values({ id: event.event_id, type: event.event_type, occurredAt, workspaceId: known ? workspaceId : null, outcome }).onConflictDoNothing();
  return { outcome };
}

async function applySubscription(workspaceId: string, d: SubscriptionData, at: Date): Promise<string> {
  const db = await database();
  const price = prices().find((p) => p.id && d.items.some((i) => i.price.id === p.id));
  if (!price) return "unknown price";
  const [before] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!before) return "no workspace";
  if (before.paddleSubscriptionId && before.paddleSubscriptionId !== d.id && before.billingStatus !== "canceled") return "second subscription";
  const status = d.status === "trialing" ? "active" : d.status;
  const cancelsAt = d.scheduled_change?.action === "cancel" ? new Date(d.scheduled_change.effective_at) : null;
  const ends = status === "canceled" ? (d.canceled_at ?? at.toISOString()) : (d.current_billing_period?.ends_at ?? null);
  // Paddle can deliver events out of order. An older one must not overwrite a newer one.
  const rows = await db
    .update(workspaces)
    .set({ plan: price.plan, billingInterval: price.interval, billingStatus: status, paddleCustomerId: d.customer_id, paddleSubscriptionId: d.id, periodEndsAt: ends ? new Date(ends) : before.periodEndsAt, cancelsAt, billingEventAt: at, firstPaidAt: before.firstPaidAt ?? (status === "active" ? at : null) })
    .where(and(eq(workspaces.id, workspaceId), or(isNull(workspaces.billingEventAt), lte(workspaces.billingEventAt, at))))
    .returning({ id: workspaces.id });
  if (!rows.length) return "older than what we have";

  const plan = PLANS[price.plan].name;
  const props = { plan: price.plan, interval: price.interval };
  const isNew = before.paddleSubscriptionId !== d.id;
  if (isNew && status === "active") {
    await track("plan_started", { workspaceId }, props);
    await audit({ workspaceId, userId: null, name: "Billing" }, "Subscription started", plan);
  } else if (before.plan !== price.plan || before.billingInterval !== price.interval) await track("plan_changed", { workspaceId }, { ...props, from: before.plan });
  if (status === "past_due" && before.billingStatus !== "past_due") {
    await track("payment_failed", { workspaceId }, props);
    for (const o of await ownerEmails(workspaceId)) await sendEmail(o.email, "paymentFailed", { plan }, { workspaceId });
  }
  const stops = status === "canceled" ? new Date(ends!) : cancelsAt;
  if (stops && !before.cancelsAt && before.billingStatus !== "canceled") {
    await track("plan_cancelled", { workspaceId }, props);
    for (const o of await ownerEmails(workspaceId)) await sendEmail(o.email, "canceled", { plan, ends: longDate(stops) }, { workspaceId });
  }
  return "applied";
}

// ---- Money back ----

/** Within 30 days of the first payment, unless the plan already did its job: winners published or an entry sold. */
export async function refundState(workspaceId: string, now = new Date()): Promise<{ open: boolean; until: Date | null; why: string | null }> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!w?.firstPaidAt) return { open: false, until: null, why: null };
  const until = new Date(w.firstPaidAt.getTime() + REFUND_DAYS * 86_400_000);
  if (now > until) return { open: false, until, why: `The ${REFUND_DAYS} days have passed.` };
  const used = await withWorkspace(workspaceId, async (tx) => {
    const [won] = await tx.select({ n: count() }).from(ballots).where(and(gt(ballots.winnersAt, w.firstPaidAt!), isNull(ballots.practiceOf), eq(ballots.kind, "ballot")));
    const [sold] = await tx.select({ n: count() }).from(orders).where(and(eq(orders.status, "paid"), gt(orders.paidAt, w.firstPaidAt!)));
    return won!.n ? "Winners were published on this plan." : sold!.n ? "An entry was sold on this plan." : null;
  });
  return { open: !used, until, why: used };
}
/** The payment partner pays back after a person has pressed the button there, so this writes to us. */
export async function askRefund(actor: Actor, email: string, reason: string): Promise<void> {
  const state = await refundState(actor.workspaceId);
  if (!state.open) throw new Problem(state.why ?? "There is no payment to give back.", "conflict");
  await askSupport({ email, topic: "Plans and payment", message: `Refund please. ${reason.trim().slice(0, 1_000) || "No reason given."}` }, { userId: actor.userId, workspaceId: actor.workspaceId });
  await track("refund_asked", actor);
}
