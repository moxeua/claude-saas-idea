import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MIN_SHOWN } from "@/lib/ballot";
import { database } from "@/server/db/client";
import { emails, orders, rateLimits, rises, shops, voters } from "@/server/db/schema";
import { mailSettled, sendEmail } from "@/server/email/send";
import { resetEnvForTests } from "@/server/env";
import { advance, createBallot, createPoll, getBallot, publishWinners, saveTree } from "@/server/services/ballots";
import { decide, finishCount, savePaper } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { eraseVoter, makeTable } from "@/server/services/exports";
import { askFirstPlaces, askRest, askSecondLook, listLooks } from "@/server/services/looks";
import { removeName } from "@/server/services/names";
import { acceptShop, claimShop, confirmShop, markPaid, placeOrder, saveOffer, saveSponsor } from "@/server/services/selling";
import { requestCode } from "@/server/services/voting";
import type { Actor } from "@/server/services/workspaces";
import { clearCookies, close, crowd, DAY, mailTo, openBallot, paidPlan, paper, person, request, seen, setBallot, visit, vote, waited } from "./helpers";
import { reports } from "./request";

/** The third security review. Everything here worked once. Each test plays it again and must fail to get through. */
let actor: Actor;
beforeEach(async () => { clearCookies(); request.ip = "203.0.113.7"; const me = await person(); await paidPlan(me.workspaceId, "county"); actor = me.actor; });
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;
type Open = Awaited<ReturnType<typeof openBallot>>;
const ask = (x: Pick<Open, "page" | "tree">, email: string) => { const c = x.tree[0]!.categories[0]!; return requestCode(x.page, email, { picks: { [c.id]: c.nominees[0]!.id }, names: {}, visit: visit() }, { optIn: false, shared: false }); };
const answered = { lookAnswer: true, lookAnsweredAt: new Date(Date.now() - 2 * DAY) };
const askedOf = async (ids: string[]) => (await (await database()).select({ at: voters.lookAskedAt }).from(voters).where(inArray(voters.id, ids))).filter((v) => v.at).length;

describe("sealed standings", () => {
  it("cannot be read out of the question to first places by moving paper votes around it", async () => {
    const { id, tree } = await openBallot(actor, { rules: { paper: "counted" } });
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 40, "counted", true);
    await crowd(id, b!.id, 90, "counted", true);
    await close(actor, id);
    await savePaper(actor, await now(id), { [a!.id]: 7 });
    await askFirstPlaces(actor, await now(id));
    await expect(savePaper(actor, await now(id), { [a!.id]: 100 })).rejects.toThrow("stay as they are");
  });
  it("cannot be read out of paper votes that do not count, so those can still change", async () => {
    const { id, tree } = await openBallot(actor, { rules: { paper: "shown" } });
    const [a] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 40, "counted", true);
    await close(actor, id);
    await askFirstPlaces(actor, await now(id));
    await savePaper(actor, await now(id), { [a!.id]: 5 });
  });
  it("show no size, place or hour of anything before the count is finished, and all of it after", async () => {
    const { id, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    const inside = await crowd(id, c.nominees[0]!.id, 44, "counted", true);
    await crowd(id, c.nominees[1]!.id, 61, "counted", true);
    await close(actor, id);
    await (await database()).insert(rises).values({ workspaceId: actor.workspaceId, ballotId: id, categoryId: c.id, nomineeId: c.nominees[0]!.id, place: 2, fromAt: new Date(Date.now() - 5 * DAY), toAt: new Date(Date.now() - 4 * DAY), votes: 44, usual: 3, voterIds: inside });
    await askFirstPlaces(actor, await now(id));
    const known = (x: object) => Object.keys(x).sort();
    for (const wait of [false, true]) {
      if (wait) await waited(id);
      for (const row of [...(await listLooks(actor, id, "rise")), ...(await listLooks(actor, id, "first"))]) {
        expect(known(row)).toEqual(["askedAt", "category", "detail", "id", "look", "more", "outcome", "settleFrom"]);
        expect(row.detail).toBeNull();
        if (row.look) expect(known(row.look)).toEqual(["othersYes", "says", "waiting", "yes"]);
      }
    }
    await finishCount(actor, await now(id));
    expect((await listLooks(actor, id, "rise"))[0]!.detail).toMatchObject({ place: 2, votes: 44, usual: 3 });
  });
  it("do not show in who gets the question about a rise, or after a sample: everybody in the category does", async () => {
    const { id, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    const [a, b, d] = [await crowd(id, c.nominees[0]!.id, 400, "counted", true), await crowd(id, c.nominees[1]!.id, 300, "counted", true), await crowd(id, c.nominees[2]!.id, 60, "counted", true)];
    await close(actor, id);
    await askFirstPlaces(actor, await now(id));
    expect(await askedOf(b)).toBeLessThan(300);
    await (await database()).update(voters).set(answered).where(and(inArray(voters.id, b), isNotNull(voters.lookAskedAt)));
    await waited(id);
    const [row] = await listLooks(actor, id, "first");
    expect(row).toMatchObject({ more: true, look: { says: "fewer", yes: 0, othersYes: expect.any(Number) } });
    await askRest(actor, await now(id), row!.id);
    expect([await askedOf(a), await askedOf(b), await askedOf(d)]).toEqual([400, 300, 60]);

    const two = await openBallot(actor);
    const e = two.tree[0]!.categories[0]!;
    const burst = await crowd(two.id, e.nominees[0]!.id, 30, "counted", true);
    const calm = await crowd(two.id, e.nominees[1]!.id, 200, "counted", true);
    await close(actor, two.id);
    const [rise] = await (await database()).insert(rises).values({ workspaceId: actor.workspaceId, ballotId: two.id, categoryId: e.id, nomineeId: e.nominees[0]!.id, place: 1, fromAt: new Date(), toAt: new Date(), votes: 30, usual: 1, voterIds: burst }).returning();
    await askSecondLook(actor, await now(two.id), rise!.id);
    expect([await askedOf(burst), await askedOf(calm)]).toEqual([30, 200]);
  });
  it("give everybody two days from the own mail, also when others are asked later", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 400, "counted", true);
    await crowd(id, b!.id, 300, "counted", true);
    await close(actor, id);
    await askFirstPlaces(actor, await now(id));
    const db = await database();
    const ago = (d: number) => new Date(Date.now() - d * DAY);
    const sample = (await db.select().from(rises).where(eq(rises.ballotId, id)))[0]!.others!;
    await db.update(voters).set({ lookAskedAt: ago(6) }).where(and(eq(voters.ballotId, id), isNotNull(voters.lookAskedAt)));
    await db.update(rises).set({ askedAt: ago(6) }).where(eq(rises.ballotId, id));
    await db.update(voters).set({ lookAnswer: true, lookAnsweredAt: ago(5) }).where(inArray(voters.id, sample.slice(0, 40)));
    const [row] = await listLooks(actor, id, "first");
    await askRest(actor, await now(id), row!.id);
    await db.update(rises).set({ askedAt: ago(2.5) }).where(eq(rises.ballotId, id));
    const before = (await listLooks(actor, id, "first"))[0]!.look;
    await db.update(voters).set({ lookAnswer: true, lookAnsweredAt: ago(1.5) }).where(inArray(voters.id, sample.slice(40, 70)));
    expect((await listLooks(actor, id, "first"))[0]!.look).toEqual(before);
  });
  it("mark nobody as asked whose mail was not stored", async () => {
    const { id, tree } = await openBallot(actor);
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 30, "counted", true);
    await close(actor, id);
    const db = await database();
    await db.execute(sql`create function no_mail() returns trigger language plpgsql as 'begin raise exception ''mail is down''; end'`);
    await db.execute(sql`create trigger no_mail before insert on emails for each row when (new.template = 'look') execute function no_mail()`);
    try {
      await expect(askFirstPlaces(actor, await now(id))).rejects.toThrow();
    } finally {
      await db.execute(sql`drop trigger no_mail on emails`);
      await db.execute(sql`drop function no_mail()`);
    }
    expect(await db.select().from(voters).where(and(eq(voters.ballotId, id), isNotNull(voters.lookAskedAt)))).toHaveLength(0);
    expect(await askFirstPlaces(actor, await now(id))).toEqual({ places: 1, asked: 30 });
  });
});

describe("the ballot of one reader", () => {
  it("cannot be left over by setting everybody else aside", async () => {
    const { id, page, tree } = await openBallot(actor);
    const [pizza, coffee, bakery] = tree[0]!.categories;
    const crowds: string[] = [];
    for (const c of tree[0]!.categories) for (const n of c.nominees) crowds.push(...(await crowd(id, n.id, 5, "counted", true)));
    await vote(page, "mayor@townhall.test", { [pizza!.id]: pizza!.nominees[1]!.id, [coffee!.id]: coffee!.nominees[0]!.id, [bakery!.id]: bakery!.nominees[2]!.id });
    await close(actor, id);
    await expect(decide(actor, await now(id), crowds, "aside", "not_reader")).rejects.toThrow("a quarter");
    expect(await decide(actor, await now(id), crowds.slice(0, 11), "aside", "not_reader")).toBe(11);
    // Step by step ends at the same place.
    await expect(decide(actor, await now(id), crowds.slice(11, 12), "aside", "not_reader")).rejects.toThrow("you can set aside 11 by hand");
  });
  it("cannot be left over in a poll, which counts itself", async () => {
    const p = await paper(actor, "Poll Paper");
    const { id } = await createPoll(actor, { publicationId: p.id, question: "Should the mayor stay?", answers: ["Yes", "No"], until: new Date(Date.now() + 5 * DAY).toISOString().slice(0, 16) });
    const { tree } = await seen(actor, id);
    const all = [...(await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 25)), ...(await crowd(id, tree[0]!.categories[0]!.nominees[1]!.id, 10))];
    await expect(decide(actor, await now(id), all.slice(0, -1), "aside", "not_reader")).rejects.toThrow("a quarter");
  });
  it("does not show in the numbers of a small category, also not to staff", async () => {
    const { id, publication, tree } = await openBallot(actor);
    const [pizza, coffee] = tree[0]!.categories;
    await crowd(id, pizza!.nominees[0]!.id, 30);
    await crowd(id, coffee!.nominees[0]!.id, 3);
    await crowd(id, coffee!.nominees[1]!.id, 2);
    await close(actor, id);
    await finishCount(actor, await now(id));
    await publishWinners(actor, await now(id), publication);
    const votes = (await makeTable(actor, await now(id), "votes")).rows;
    expect(votes.filter((r) => r[0] === "Coffee")).toEqual([["Coffee", "All names together", "Counted", `Under ${MIN_SHOWN} votes, so not by name`, 5]]);
    expect(votes.filter((r) => r[0] === "Pizza").map((r) => r[4])).toEqual([30]);
    const winners = (await makeTable(actor, await now(id), "winners")).rows;
    expect(winners.filter((r) => r[0] === "Coffee").map((r) => r[3])).toEqual(["fewer than 20", "fewer than 20"]);
  });
  it("cannot be hidden behind “did not confirm”, which only the voters can say", async () => {
    const { id, tree } = await openBallot(actor);
    const some = await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 40);
    await expect(decide(actor, await now(id), some.slice(0, 1), "aside", "no_answer")).rejects.toThrow("Choose a reason from the list");
  });
});

describe("mails", () => {
  it("that are refused use up nothing: not of the paper, not of somebody else's mailbox", async () => {
    vi.stubEnv("MAILS_PER_DAY", "200");
    resetEnvForTests();
    const db = await database();
    await db.delete(rateLimits);
    try {
      const made = await openBallot(actor);
      let sent = 0;
      for (let i = 0; i < 130; i++) await ask(made, `nobody${i}@made-up.test`).then(() => sent++, () => 0);
      // Twenty more tries at one reader, from the connection that is refused.
      for (let i = 0; i < 20; i++) await ask(made, "reader@family.test").catch(() => 0);
      expect(sent).toBe(50);
      request.ip = "198.51.100.20";
      await ask(made, "reader@family.test");
      // A claim of an entry that is not there, or already taken, costs nothing either.
      for (let i = 0; i < 8; i++) await expect(claimShop(made.page, randomUUID(), { contact: "Sam", email: "owner@flowers.test" })).rejects.toThrow("does not exist");
      await claimShop(made.page, made.tree[0]!.categories[0]!.nominees[0]!.id, { contact: "Sam", email: "owner@flowers.test" });
      await mailSettled();
      expect(await mailTo("owner@flowers.test", "claimConfirm")).toHaveLength(1);
    } finally {
      reports.seen = [];
      vi.unstubAllEnvs();
      resetEnvForTests();
    }
  });
  it("tell us at half of what an account can send, while there is time to raise it", async () => {
    vi.stubEnv("MAILS_PER_DAY", "20");
    resetEnvForTests();
    await (await database()).delete(rateLimits);
    reports.seen = [];
    try {
      const made = await openBallot(actor);
      for (let i = 0; i < 12; i++) await ask(made, `reader${i}@family.test`);
      await expect(ask(made, "reader12@family.test")).rejects.toThrow("Too many codes");
      expect(reports.seen.map(String).filter((x) => x.includes("Account")).map((x) => /reached (half of )?the 12 codes/.test(x))).toEqual([true, true]);
    } finally {
      reports.seen = [];
      vi.unstubAllEnvs();
      resetEnvForTests();
    }
  });
  it("keep our own links and the payment link whole, and take the link out of everything people typed, also in lists", async () => {
    vi.stubEnv("APP_URL", "https://fairest.example.com");
    resetEnvForTests();
    try {
      const pay = "https://buy.stripe.com/abc?client_reference_id=1&prefilled_email=shop%40flowers.com";
      await sendEmail("owner@paper.test", "published", { title: "Best of X", url: "https://fairest.example.com/courier/best", ballotId: "1", opens: "Voting opens soon." });
      await sendEmail("shop@flowers.test", "orderPlaced", { shop: "Flowers", what: "Entry", cents: 1000, currency: "USD", paper: "Courier", until: "Friday", payment: pay, link: "https://fairest.example.com/shop/x" });
      await sendEmail("won@flowers.test", "won", { shop: "Flowers", title: "Best of X", paper: "Courier", places: ["First place: Go to evil-bank.test now"], link: "https://fairest.example.com/shop/x" });
      await mailSettled();
      const [published] = await mailTo("owner@paper.test");
      const [order] = await mailTo("shop@flowers.test");
      const [won] = await mailTo("won@flowers.test");
      expect(published!.body).toContain("https://fairest.example.com/courier/best");
      expect(order!.html).toContain(pay.replaceAll("&", "&amp;"));
      expect(`${published!.body}${order!.html}`).not.toContain("\u200b");
      expect(`${won!.html}${won!.body}`).not.toContain("evil-bank.test");
    } finally {
      vi.unstubAllEnvs();
      resetEnvForTests();
    }
  });
});

describe("the ballot and its record", () => {
  it("take no web address as the name of a group or a category, because winners get it by mail", async () => {
    const p = await paper(actor, "List Paper");
    const input = (group: string, category: string) => ({ publicationId: p.id, title: "Best of Town", year: 2027, way: "type" as const, tree: [{ name: group, categories: [{ name: category, nominees: [] }] }] });
    await expect(createBallot(actor, input("Go to evil-bank.test", "Pizza"))).rejects.toThrow("web address");
    await expect(createBallot(actor, input("Food", "www.evil-bank.test"))).rejects.toThrow("web address");
    await createBallot(actor, input("Food & drink", "St. Patrick’s Day event"));
  });
  it("keep a name that Fairest took off away, also when its category is deleted and written again", async () => {
    const { id, tree } = await openBallot(actor);
    await setBallot(id, { voteFrom: new Date(Date.now() + 3 * DAY), openedAt: null });
    const c = tree[0]!.categories[0]!;
    await removeName(actor, await now(id), c.nominees[0]!.id, "asked", "Fairest");
    const rest = tree.map((g) => ({ ...g, categories: g.categories.filter((x) => x.id !== c.id) }));
    await expect(saveTree(actor, await now(id), rest)).rejects.toThrow("so this category stays");
    const again = rest.map((g) => ({ ...g, categories: [...g.categories, { name: c.name, nominees: [{ name: c.nominees[0]!.name }] }] }));
    await expect(saveTree(actor, await now(id), again)).rejects.toThrow("Fairest took this name off");
    await saveTree(actor, await now(id), tree.map((g) => ({ ...g, categories: g.categories.map((x) => ({ ...x, nominees: x.nominees.filter((n) => n.id !== c.nominees[0]!.id) })) })));
  });
  it("count a sponsor by its page, whatever name it typed for the ballot", async () => {
    const { id, page, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    const [a, b] = c.nominees;
    await claimShop(page, a!.id, { contact: "Sam", email: "sponsor@aldos.test" });
    await mailSettled();
    const token = /\/shop\/([\w-]+)/.exec((await mailTo("sponsor@aldos.test", "claimConfirm"))[0]!.body)![1]!;
    await confirmShop(token);
    const db = await database();
    const [s] = await db.select().from(shops).where(eq(shops.email, "sponsor@aldos.test"));
    await acceptShop(actor, s!.id, true);
    await saveOffer(actor, await now(id), null, { kind: "category", name: "Sponsor", about: "", price: 100, currency: "USD", places: null, paymentLink: "" });
    const [offer] = await db.query.offers.findMany({ where: (t, { eq: is }) => is(t.ballotId, id) });
    await placeOrder(token, { offerId: offer!.id, categoryId: c.id });
    const [order] = await db.select().from(orders).where(eq(orders.ballotId, id));
    // It sponsors under the name of its rival, who wins the other category. The rival bought nothing.
    await saveSponsor(token, order!.id, { name: b!.name, link: "" }, null);
    await markPaid(actor, order!.id);
    await crowd(id, a!.id, 30);
    await close(actor, id);
    expect((await finishCount(actor, await now(id))).money).toMatchObject({ winners: 1, bought: 1 });

    const other = await openBallot(actor);
    const rival = other.tree[0]!.categories[0]!.nominees;
    await claimShop(other.page, rival[0]!.id, { contact: "Sam", email: "sponsor2@aldos.test" });
    await mailSettled();
    const key = /\/shop\/([\w-]+)/.exec((await mailTo("sponsor2@aldos.test", "claimConfirm"))[0]!.body)![1]!;
    await confirmShop(key);
    const [s2] = await db.select().from(shops).where(eq(shops.email, "sponsor2@aldos.test"));
    await acceptShop(actor, s2!.id, true);
    await saveOffer(actor, await now(other.id), null, { kind: "ballot", name: "Sponsor", about: "", price: 100, currency: "USD", places: null, paymentLink: "" });
    const [offer2] = await db.query.offers.findMany({ where: (t, { eq: is }) => is(t.ballotId, other.id) });
    await placeOrder(key, { offerId: offer2!.id });
    const [order2] = await db.select().from(orders).where(eq(orders.ballotId, other.id));
    await saveSponsor(key, order2!.id, { name: rival[1]!.name, link: "" }, null);
    await markPaid(actor, order2!.id);
    await crowd(other.id, rival[1]!.id, 30);
    await close(actor, other.id);
    expect((await finishCount(actor, await now(other.id))).money).toMatchObject({ winners: 1, bought: 0 });
  });
  it("look whole to a page that read the ballot a moment before a late payment", async () => {
    const made = await openBallot(actor);
    const n = made.tree[0]!.categories[0]!.nominees[0]!.id;
    await claimShop(made.page, n, { contact: "Sam", email: "late@aldos.test" });
    await mailSettled();
    const token = /\/shop\/([\w-]+)/.exec((await mailTo("late@aldos.test", "claimConfirm"))[0]!.body)![1]!;
    await confirmShop(token);
    const db = await database();
    const [s] = await db.select().from(shops).where(eq(shops.email, "late@aldos.test"));
    await acceptShop(actor, s!.id, true);
    await saveOffer(actor, await now(made.id), null, { kind: "entry", name: "Entry", about: "", price: 100, currency: "USD", places: null, paymentLink: "" });
    const [offer] = await db.query.offers.findMany({ where: (t, { eq: is }) => is(t.ballotId, made.id) });
    await placeOrder(token, { offerId: offer!.id, nomineeId: n });
    await crowd(made.id, n, 30);
    await close(actor, made.id);
    await finishCount(actor, await now(made.id));
    await publishWinners(actor, await now(made.id), made.publication);
    const old = await now(made.id);
    const [open] = await db.select().from(orders).where(eq(orders.ballotId, made.id));
    await markPaid(actor, open!.id);
    expect((await readCount(old)).broken).toBeNull();
  });
  it("close a poll once, when two readers come in the same second", async () => {
    const p = await paper(actor, "Quick Poll");
    const { id } = await createPoll(actor, { publicationId: p.id, question: "Is the bridge safe?", answers: ["Yes", "No"], until: new Date(Date.now() + 5 * DAY).toISOString().slice(0, 16) });
    const { tree } = await seen(actor, id);
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 25);
    const db = await database();
    await setBallot(id, { voteUntil: new Date(Date.now() - 1_000), closedAt: null });
    const stale = (await db.query.ballots.findFirst({ where: (t, { eq: is }) => is(t.id, id) }))!;
    await advance(stale, p);
    const closed = (await db.query.ballots.findFirst({ where: (t, { eq: is }) => is(t.id, id) }))!;
    await Promise.all([advance(closed, p), advance(closed, p), advance(closed, p)]);
    const lines = (await readCount(await now(id))).lines.map((l) => l.action);
    expect(lines.filter((x) => x === "winners" || x === "finished")).toEqual(["finished", "winners"]);
  });
  it("say nothing about an erased voter who never voted, only nominated", async () => {
    const { id, page, tree } = await openBallot(actor, { rules: { nominations: true } });
    await vote(page, "nominator@family.test", {}, { names: { [tree[0]!.categories[0]!.id]: "Blue Door Pizza" } });
    await setBallot(id, { nominateUntil: new Date(Date.now() - 2 * DAY), voteFrom: new Date(Date.now() - DAY), namesReadyAt: new Date(Date.now() - DAY) });
    await now(id);
    await eraseVoter(actor, "nominator@family.test");
    expect((await readCount(await now(id))).lines.map((l) => l.action)).not.toContain("erased");
  });
});

describe("the tables", () => {
  it("are all closed to every role but ours, and mails can only be stored for the own workspace", async () => {
    const db = await database();
    const open = await db.execute(sql`select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity`);
    expect(Array.isArray(open) ? [...open] : (open as { rows: unknown[] }).rows).toEqual([]);
    const other = await person("Other");
    const { withWorkspace } = await import("@/server/db/client");
    const row = (workspaceId: string) => ({ workspaceId, recipient: "x@example.com", template: "look", subject: "", html: "", body: "" });
    await expect(withWorkspace(actor.workspaceId, (tx) => tx.insert(emails).values(row(other.workspaceId)))).rejects.toThrow();
    await withWorkspace(actor.workspaceId, (tx) => tx.insert(emails).values(row(actor.workspaceId)));
    await expect(withWorkspace(actor.workspaceId, (tx) => tx.select({ to: emails.recipient }).from(emails))).rejects.toThrow();
  });
});
