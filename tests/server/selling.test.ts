import { createHmac } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { csvOf, harmless } from "@/server/download";
import { database } from "@/server/db/client";
import { orders, voters } from "@/server/db/schema";
import { mailSettled } from "@/server/email/send";
import { getBallot, publishWinners } from "@/server/services/ballots";
import { finishCount } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { eraseVoter, exportAccount, makeTable, winnersText } from "@/server/services/exports";
import { acceptShop, cancelOrder, claimShop, confirmShop, listOffers, listOrders, listShops, markPaid, placeOrder, saveEntry, saveOffer, saveStripeSecret, shopByToken, stripeWebhook } from "@/server/services/selling";
import type { Actor } from "@/server/services/workspaces";
import { clearCookies, close, mailTo, openBallot, paidPlan, person, seen, vote } from "./helpers";
import { reported } from "./request";

let actor: Actor;
let made: Awaited<ReturnType<typeof openBallot>>;
beforeEach(async () => {
  clearCookies();
  const p = await person();
  await paidPlan(p.workspaceId, "town");
  actor = p.actor;
  made = await openBallot(actor);
});
const now = async () => (await getBallot(actor.workspaceId, made.id)).ballot;
let n = 0;
/** A shop that claimed its entry and was accepted. */
async function shop(entry: { id: string; name: string }, accept = true) {
  const email = `shop${++n}@example.com`;
  await claimShop(made.page, entry.id, { contact: "Sam", email });
  await mailSettled();
  const token = /shop\/([\w-]{40,50})/.exec((await mailTo(email, "claimConfirm"))[0]!.body)![1]!;
  await confirmShop(token);
  const row = (await listShops(actor.workspaceId, made.id)).find((s) => s.email === email)!;
  if (accept) await acceptShop(actor, row.id, true);
  return { token, email, id: row.id };
}
const offer = (over: object = {}) => saveOffer(actor, made.page.ballot, null, { kind: "entry", name: "Bigger entry", about: "", price: 75, currency: "USD", places: null, paymentLink: "https://buy.stripe.com/test_abc", ...over });

describe("shops", () => {
  it("AC17 a shop edits its page only after its address is confirmed and staff said yes", async () => {
    const entry = made.tree[0]!.categories[0]!.nominees[0]!;
    const s = await shop(entry, false);
    await expect(saveEntry(s.token, entry.id, { about: "Best crust", link: "" }, null)).rejects.toThrow("accepted first");
    await expect(claimShop(made.page, entry.id, { contact: "Eve", email: "eve@example.com" })).resolves.toBeUndefined();
    await acceptShop(actor, s.id, true);
    await saveEntry(s.token, entry.id, { about: "Best crust", link: "https://aldos.example.com" }, null);
    await expect(claimShop(made.page, entry.id, { contact: "Eve", email: "eve2@example.com" })).rejects.toThrow("already claimed");
    await expect(saveEntry(s.token, made.tree[0]!.categories[0]!.nominees[1]!.id, { about: "Bad", link: "" }, null)).rejects.toThrow();
    await expect(saveEntry(s.token, entry.id, { about: "", link: "javascript:alert(1)" }, null)).rejects.toThrow();
    expect(await shopByToken("x".repeat(43))).toBeNull();
  });

  it("AC36 only a signed payment turns the entry on, and AC38 it then says Paid", async () => {
    const entry = made.tree[0]!.categories[0]!.nominees[0]!;
    const s = await shop(entry);
    await offer();
    const [o] = await listOffers(actor.workspaceId, made.id);
    const { pay } = await placeOrder(s.token, { offerId: o!.id, nomineeId: entry.id });
    const [order] = await listOrders(actor.workspaceId, made.id);
    expect(new URL(pay!).searchParams.get("client_reference_id")).toBe(order!.id);
    const secret = "whsec_abcdefghijklmnop1234";
    const body = (over: object = {}) => JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_1", client_reference_id: order!.id, payment_status: "paid", payment_intent: "pi_1", amount_total: 7500, currency: "usd", ...over } } });
    const sign = (b: string, key = secret, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac("sha256", key).update(`${t}.${b}`).digest("hex")}`;
    expect((await stripeWebhook(made.publication.id, body(), sign(body()))).status).toBe(404);
    await saveStripeSecret(actor, made.publication.id, secret);
    for (const bad of [null, sign(body(), "whsec_wrongwrongwrongwrong"), sign(body(), secret, 1_700_000_000)]) expect((await stripeWebhook(made.publication.id, body(), bad)).status).toBe(400);
    const cheap = body({ amount_total: 100 });
    expect((await stripeWebhook(made.publication.id, cheap, sign(cheap))).outcome).toBe("wrong amount");
    reported("paid with another amount");
    const open = body({ payment_status: "unpaid" });
    expect((await stripeWebhook(made.publication.id, open, sign(open))).outcome).toBe("not used");
    const paidOf = async () => (await seen(actor, made.id)).page.groups[0]!.categories[0]!.nominees.find((x) => x.id === entry.id)!.paid;
    expect(await paidOf()).toBe(false);
    expect((await stripeWebhook(made.publication.id, body(), sign(body()))).outcome).toBe("paid");
    expect((await stripeWebhook(made.publication.id, body(), sign(body()))).outcome).toBe("again");
    expect(await paidOf()).toBe(true);
    await mailSettled();
    expect(await mailTo(s.email, "orderPaid")).toHaveLength(1);
    expect(await mailTo(s.email, "orderPlaced")).toHaveLength(1);
  });

  it("AC37 one place is held for 48 hours, also when two shops press at once; a late payment is not lost", async () => {
    const [a, b] = made.tree[0]!.categories[0]!.nominees;
    const [s1, s2] = [await shop(a!), await shop(b!)];
    await offer({ kind: "category", name: "Pizza sponsor", places: 1 });
    const [o] = await listOffers(actor.workspaceId, made.id);
    const categoryId = made.tree[0]!.categories[0]!.id;
    const both = await Promise.allSettled([placeOrder(s1.token, { offerId: o!.id, categoryId }), placeOrder(s2.token, { offerId: o!.id, categoryId })]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const loser = both[0]!.status === "rejected" ? s1 : s2;
    await expect(placeOrder(loser.token, { offerId: o!.id, categoryId })).rejects.toThrow("Taken");
    const [first] = await listOrders(actor.workspaceId, made.id);
    await (await database()).update(orders).set({ reservedUntil: new Date(Date.now() - 1000) }).where(eq(orders.id, first!.id));
    await placeOrder(loser.token, { offerId: o!.id, categoryId });
    const second = (await listOrders(actor.workspaceId, made.id)).find((x) => x.id !== first!.id)!;
    expect(await markPaid(actor, second.id)).toBe("paid");
    expect(await markPaid(actor, first!.id)).toBe("late");
    expect((await listOrders(actor.workspaceId, made.id)).find((x) => x.id === first!.id)!.status).toBe("late");
    await cancelOrder(actor, second.id);
    expect((await readCount(await now())).lines.map((l) => l.action)).toEqual(expect.arrayContaining(["sold", "sale_undone"]));
  });

  it("only an accepted shop can order, two open orders at most, and the free plan does not sell", async () => {
    const cats = made.tree[0]!.categories;
    const waiting = await shop(cats[1]!.nominees[0]!, false);
    await offer({ kind: "category", name: "Sponsor" });
    const [o] = await listOffers(actor.workspaceId, made.id);
    await expect(placeOrder(waiting.token, { offerId: o!.id, categoryId: cats[1]!.id })).rejects.toThrow("accept your page first");
    const s = await shop(cats[0]!.nominees[0]!);
    await placeOrder(s.token, { offerId: o!.id, categoryId: cats[0]!.id });
    await placeOrder(s.token, { offerId: o!.id, categoryId: cats[1]!.id });
    await expect(placeOrder(s.token, { offerId: o!.id, categoryId: cats[2]!.id })).rejects.toThrow("two open orders");
    const free = await person("Free");
    const own = await openBallot(free.actor);
    await expect(saveOffer(free.actor, own.page.ballot, null, { kind: "entry", name: "Bigger", about: "", price: 1, currency: "USD", places: null, paymentLink: "" })).rejects.toThrow("starts with the Town plan");
  });

  it("money lines count businesses that paid, and winners get their badge mail", async () => {
    const [a, b] = made.tree[0]!.categories[0]!.nominees;
    const s = await shop(a!);
    await offer();
    const [o] = await listOffers(actor.workspaceId, made.id);
    await placeOrder(s.token, { offerId: o!.id, nomineeId: a!.id });
    await markPaid(actor, (await listOrders(actor.workspaceId, made.id))[0]!.id);
    const cat = made.tree[0]!.categories[0]!.id;
    for (let i = 0; i < 3; i++) await vote(made.page, `w${i}@example.com`, { [cat]: i ? a!.id : b!.id });
    await close(actor, made.id);
    const result = await finishCount(actor, await now());
    expect(result.money).toMatchObject({ winners: 1, bought: 1 });
    await publishWinners(actor, await now(), made.publication);
    await mailSettled();
    const [won] = await mailTo(s.email, "won");
    expect(won!.body).toContain("First place: Pizza");
    expect((await shopByToken(s.token))!.entries[0]).toMatchObject({ place: 1, paid: true });
  });
});

describe("exports", () => {
  it("AC44 cells that start like a formula are harmless", () => {
    expect(["=1+1", "+1", "-1", "@x", "\tx", "ok", 5].map(harmless)).toEqual(["'=1+1", "'+1", "'-1", "'@x", "'\tx", "ok", 5]);
    expect(csvOf({ headers: ["a"], rows: [["=HYPERLINK(\"x\")"], ['quo"te']] })).toBe('\ufeffa\r\n"\'=HYPERLINK(""x"")"\r\n"quo""te"');
  });
  it("AC43 the mail list holds only readers who ticked the box, and AC53 one voter can be erased", async () => {
    const cat = made.tree[0]!.categories[0]!;
    const picks = { [cat.id]: cat.nominees[0]!.id };
    await vote(made.page, "yes@example.com", picks, { optIn: true });
    await vote(made.page, "no@example.com", picks);
    const readers = await makeTable(actor, await now(), "readers");
    expect(readers.rows.map((r) => r[0])).toEqual(["yes@example.com"]);
    expect(await eraseVoter(actor, "YES@example.com")).toEqual({ ballots: 1 });
    expect((await makeTable(actor, await now(), "readers")).rows).toHaveLength(0);
    // The same mailbox changes its vote, it does not get a second one.
    await vote(made.page, "yes@example.com", picks);
    const rows = await (await database()).select({ n: sql<number>`count(*)::int` }).from(voters).where(eq(voters.ballotId, made.id));
    expect(rows[0]!.n).toBe(2);
    await close(actor, made.id);
    await finishCount(actor, await now());
    await eraseVoter(actor, "yes@example.com");
    const left = await (await database()).select({ code: voters.emailCode, email: voters.email }).from(voters).where(eq(voters.ballotId, made.id));
    expect(left.filter((v) => v.code === null && v.email === null)).toHaveLength(1);
    const text = await winnersText(actor, await now());
    expect(text).toContain("Pizza\nFirst: ");
    const all = await exportAccount(actor);
    expect(JSON.stringify(all)).not.toContain("no@example.com");
    expect((all.ballots as unknown[]).length).toBe(1);
  });
});
