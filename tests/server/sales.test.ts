import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { nameKey } from "@/lib/names";
import { recordText } from "@/lib/record-text";
import { database } from "@/server/db/client";
import { readyBallots } from "@/server/db/schema";
import { mailSettled } from "@/server/email/send";
import { advertiserState, saveAdvertisers, settleDoubt } from "@/server/services/advertisers";
import { getBallot, publishWinners, runAgain } from "@/server/services/ballots";
import { listCalls, saveCall } from "@/server/services/calls";
import { finishCount } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { makeTable } from "@/server/services/exports";
import { purge } from "@/server/services/jobs";
import { renameName } from "@/server/services/names";
import { deleteReady, listReady, prepareReady, READY_DAYS, readReady, takeReady } from "@/server/services/ready";
import { acceptShop, cancelOrder, claimShop, confirmShop, listOffers, listOrders, listShops, markPaid, placeOrder, saveOffer, shopByToken } from "@/server/services/selling";
import type { Actor } from "@/server/services/workspaces";
import { actorFor, clearCookies, close, crowd, DAY, mailTo, openBallot, paidPlan, person, setBallot } from "./helpers";

let actor: Actor;
let made: Awaited<ReturnType<typeof openBallot>>;
const TREE = [{ name: "Food", categories: [
  { name: "Pizza", nominees: [{ name: "Aldo's" }, { name: "Blue Door" }] },
  { name: "Coffee", nominees: [{ name: "Blue Door" }, { name: "Corner House Coffee" }] },
  { name: "Bakery", nominees: [{ name: "Halloway's" }, { name: "Corner House Coffee" }] },
] }];
beforeEach(async () => {
  clearCookies();
  const p = await person();
  await paidPlan(p.workspaceId, "town");
  actor = p.actor;
  made = await openBallot(actor, { tree: TREE });
});
const now = async (id = made.id) => (await getBallot(actor.workspaceId, id)).ballot;
const entry = (category: number, name: string) => made.tree[0]!.categories[category]!.nominees.find((x) => x.name === name)!;
let serial = 0;
async function shop(nominee: { id: string }) {
  const email = `sales${++serial}@example.com`;
  await claimShop(made.page, nominee.id, { contact: "Sam", email });
  await mailSettled();
  const token = /shop\/([\w-]{40,50})/.exec((await mailTo(email, "claimConfirm"))[0]!.body)![1]!;
  await confirmShop(token);
  await acceptShop(actor, (await listShops(actor.workspaceId, made.id)).find((s) => s.email === email)!.id, true);
  return token;
}
/** Aldo's wins Pizza, Blue Door Coffee, Halloway's Bakery. */
async function finish(publish = true) {
  await crowd(made.id, entry(0, "Aldo's").id, 30);
  await crowd(made.id, entry(1, "Blue Door").id, 30);
  await crowd(made.id, entry(2, "Halloway's").id, 30);
  await close(actor, made.id);
  const result = await finishCount(actor, await now());
  if (publish) await publishWinners(actor, await now(), made.publication);
  return result;
}

describe("call list", () => {
  it("AC70 names every business once, keeps phone and note, and shows places only once winners are public", async () => {
    await shop(entry(1, "Corner House Coffee"));
    const { rows, total } = await listCalls(actor.workspaceId, await now());
    expect(total).toBe(4);
    // Whoever has a page comes first, then whoever is in several categories.
    expect(rows.map((r) => r.name)).toEqual(["Corner House Coffee", "Blue Door", "Aldo's", "Halloway's"]);
    expect(rows[0]).toMatchObject({ page: "has", categories: ["Coffee", "Bakery"], state: "open", places: [] });
    const key = nameKey("Blue Door");
    await saveCall(actor, await now(), key, { state: "maybe", phone: "555-0134", note: "Ask for Rita, after lunch" });
    await saveCall(actor, await now(), key, { state: "yes", phone: "555-0134", note: "Ask for Rita, after lunch" });
    expect((await listCalls(actor.workspaceId, await now(), { q: "rita" })).rows.map((r) => [r.name, r.state])).toEqual([["Blue Door", "yes"]]);
    expect((await listCalls(actor.workspaceId, await now(), { state: "open" })).total).toBe(3);
    await expect(saveCall(actor, await now(), "nobody", { state: "yes", phone: "", note: "" })).rejects.toThrow("not on the ballot");
    await finish(false);
    expect((await listCalls(actor.workspaceId, await now())).rows.flatMap((r) => r.places)).toEqual([]);
    await publishWinners(actor, await now(), made.publication);
    expect((await listCalls(actor.workspaceId, await now(), { q: "Blue" })).rows[0]!.places).toEqual([{ category: "Coffee", place: 1 }]);
  });

  it("AC70 follows a new spelling and into next year, and a seller can take it along but no other paper can read it", async () => {
    await saveCall(actor, await now(), nameKey("Aldo's"), { state: "no", phone: "555-0100", note: "Closed on Mondays" });
    await renameName(actor, await now(), entry(0, "Aldo's").id, "Aldo's Pizzeria");
    expect((await listCalls(actor.workspaceId, await now(), { q: "Aldo" })).rows[0]).toMatchObject({ name: "Aldo's Pizzeria", phone: "555-0100", state: "no" });
    const seller = await actorFor(actor.workspaceId, null, "Lee", "seller");
    const table = await makeTable(seller, await now(), "calls");
    expect(table.rows.find((r) => r[0] === "Aldo's Pizzeria")).toEqual(expect.arrayContaining(["555-0100", "Closed on Mondays"]));
    const other = await person("Other");
    expect((await listCalls(other.workspaceId, await now())).rows).toEqual([]);
    await finish();
    const next = await runAgain(actor, await now());
    expect((await listCalls(actor.workspaceId, await now(next), { q: "Aldo" })).rows[0]).toMatchObject({ phone: "555-0100", note: "Closed on Mondays", state: "open" });
  });
});

describe("winner packages", () => {
  it("AC71 are for sale only once winners are public, only for a place, and never count as having paid before", async () => {
    const token = await shop(entry(0, "Aldo's"));
    const loser = await shop(entry(2, "Corner House Coffee"));
    await saveOffer(actor, await now(), null, { kind: "winner", name: "Winner’s page", about: "A half page in the winners issue", price: 250, currency: "USD", places: null, paymentLink: "" });
    const [o] = await listOffers(actor.workspaceId, made.id);
    await expect(placeOrder(token, { offerId: o!.id, nomineeId: entry(0, "Aldo's").id })).rejects.toThrow();
    expect((await finish()).money.bought).toBe(0);
    await expect(placeOrder(loser, { offerId: o!.id, nomineeId: entry(2, "Corner House Coffee").id })).rejects.toThrow("Only winners");
    await placeOrder(token, { offerId: o!.id, nomineeId: entry(0, "Aldo's").id });
    const order = (await listOrders(actor.workspaceId, made.id)).find((x) => x.kind === "winner")!;
    expect(await markPaid(actor, order.id)).toBe("paid");
    const count = await readCount(await now());
    expect(count.result!.money.bought).toBe(0);
    expect(count.lines.map((l) => recordText(l.action, l.detail))).toContain("A winner package was sold, after the count.");
    expect(count.broken).toBeNull();
    expect((await shopByToken(token))!.entries[0]).toMatchObject({ paid: false });
    await cancelOrder(actor, order.id);
  });
});

describe("advertisers by name", () => {
  it("AC72 asks about names that look alike, and says on the count page what was left open", async () => {
    // Voting is open in this ballot, so take it back a step.
    await setBallot(made.id, { voteFrom: new Date(Date.now() + 5 * DAY) });
    await saveAdvertisers(actor, await now(), "Aldo's Pizza Kitchen LLC\nHalloway's Bakery\nBlue Door Realty\nSomebody else");
    const pairs = (await advertiserState(actor, made.id))!;
    expect(pairs.entries).toBe(4);
    expect(pairs.doubts.map((d) => d.name).sort()).toEqual(["Aldo's", "Blue Door", "Halloway's"]);
    await settleDoubt(actor, await now(), { name: "Aldo's", advertiser: "Aldo's Pizza Kitchen LLC", same: true });
    await settleDoubt(actor, await now(), { name: "Blue Door", advertiser: "Blue Door Realty", same: false });
    await expect(settleDoubt(actor, await now(), { name: "Aldo's", advertiser: "Never listed", same: true })).rejects.toThrow("Reload");
    expect((await advertiserState(actor, made.id))!.doubts).toEqual([{ name: "Halloway's", advertiser: "Halloway's Bakery" }]);
    // The answers stay when the list is pasted again.
    await saveAdvertisers(actor, await now(), "Aldo's Pizza Kitchen LLC\nHalloway's Bakery\nBlue Door Realty");
    expect((await advertiserState(actor, made.id))!.doubts).toHaveLength(1);
    await setBallot(made.id, { voteFrom: new Date(Date.now() - DAY) });
    await expect(settleDoubt(actor, await now(), { name: "Halloway's", advertiser: "Halloway's Bakery", same: true })).rejects.toThrow("locked");
    expect((await finish()).money).toMatchObject({ winners: 3, advertisers: 1, near: 1, listed: 3 });
  });
});

describe("ballots for papers", () => {
  const tree = [{ name: "Food", categories: [{ name: "Best Pizza", nominees: [{ name: "Aldo's" }] }] }];
  const input = { paper: "Elk Creek Herald", place: "Elk Creek", title: "Best of Elk Creek 2027", sourceUrl: "https://elkcreek.example.com/best-of", tree };
  it("AC73 only the link opens a prepared ballot, it can be taken over and deleted, and it goes by itself", async () => {
    const token = await prepareReady(input);
    const [row] = await listReady();
    expect(JSON.stringify(row)).not.toContain(token);
    expect(row!.openedAt).toBeNull();
    expect(await readReady(row!.id)).toBeNull();
    expect(await readReady("x".repeat(32))).toBeNull();
    expect(await takeReady(token)).toEqual({ tree, paper: input.paper, place: input.place, title: input.title });
    const [after] = await listReady();
    expect(after!.openedAt && after!.takenAt).toBeTruthy();
    await deleteReady("wrong");
    expect(await readReady(token)).not.toBeNull();
    await deleteReady(token);
    await expect(takeReady(token)).rejects.toThrow("no longer good");

    const second = await prepareReady(input);
    const db = await database();
    await db.update(readyBallots).set({ expiresAt: new Date(Date.now() - 1_000) }).where(eq(readyBallots.id, (await listReady())[0]!.id));
    expect(await readReady(second)).toBeNull();
    await purge(new Date());
    expect((await listReady()).filter((r) => r.paper === input.paper)).toEqual([]);
    expect(READY_DAYS).toBe(60);
  });
  it("AC73 a list needs a category and a real address", async () => {
    await expect(prepareReady({ ...input, sourceUrl: "javascript:alert(1)" })).rejects.toThrow();
    await expect(prepareReady({ ...input, tree: [] })).rejects.toThrow("at least one category");
  });
});
