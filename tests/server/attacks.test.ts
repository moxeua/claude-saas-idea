import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyAction } from "@/app/(auth)/verify/actions";
import { logInAction, signUpAction } from "@/app/(auth)/actions";
import * as desk from "@/app/app/desk-actions";
import { lookalikes } from "@/lib/names";
import { database, withWorkspace } from "@/server/db/client";
import { ballots, emails, images, nominees, orders, picks, rateLimits, sessions, voters } from "@/server/db/schema";
import { mailsPerDay } from "@/server/email/caps";
import { mailSettled } from "@/server/email/send";
import { resetEnvForTests } from "@/server/env";
import { report } from "@/server/errors";
import { caller, household } from "@/server/limits";
import { createBallot, getBallot, publishWinners } from "@/server/services/ballots";
import { decide, finishCount, listVoters, savePaper } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { eraseVoter, makeTable } from "@/server/services/exports";
import { runJobs } from "@/server/services/jobs";
import { addName, listNames, removeName, renameName, restoreName } from "@/server/services/names";
import { acceptShop, claimShop, confirmShop, listOffers, listShops, markPaid, placeOrder, saveEntry, saveOffer } from "@/server/services/selling";
import { confirmCode, confirmLink, readLink, requestCode, voteAgain } from "@/server/services/voting";
import { changeRole, inviteMember, type Actor } from "@/server/services/workspaces";
import { acceptInvite } from "@/server/services/accounts";
import { requireAdmin } from "@/server/session";
import { clearCookies, close, codeFor, crowd, DAY, mailTo, openBallot, paidPlan, PASSWORD, person, request, rowsOf, seen, setBallot, visit, vote } from "./helpers";
import { jar, reported, reports } from "./request";

/**
 * Attacks that worked once, found by an independent security review before the launch, played again. Each one must fail.
 * The review is described in factory/qa. New findings get their test here.
 */
let actor: Actor;
let me: Awaited<ReturnType<typeof person>>;
beforeEach(async () => {
  clearCookies();
  request.ip = "203.0.113.7";
  me = await person();
  await paidPlan(me.workspaceId, "county");
  actor = me.actor;
});
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;
const lines = async (id: string) => (await readCount(await now(id))).lines;
const form = (values: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, v); return f; };
/** Actions answer a success with a redirect, which is an error in Next's eyes. */
const run = async (p: Promise<unknown>) => p.catch((e: { digest?: string }) => ({ redirect: String(e.digest) }));
const choose = (tree: Awaited<ReturnType<typeof openBallot>>["tree"], place = 0) => ({ [tree[0]!.categories[0]!.id]: tree[0]!.categories[0]!.nominees[place]!.id });
const askCode = (page: Awaited<ReturnType<typeof openBallot>>["page"], email: string, picksOf: Record<string, string>, optIn = false) => requestCode(page, email, { picks: picksOf, names: {}, visit: visit() }, { optIn, shared: false });
async function linkFor(email: string) {
  await mailSettled();
  return /confirm\?t=([\w-]+)/.exec((await mailTo(email, "code"))[0]!.body)![1]!;
}
async function shopOf(page: Awaited<ReturnType<typeof openBallot>>["page"], nomineeId: string, email: string) {
  await claimShop(page, nomineeId, { contact: "Sam", email });
  await mailSettled();
  const token = /shop\/([\w-]+)/.exec((await mailTo(email, "claimConfirm"))[0]!.body)![1]!;
  await confirmShop(token);
  await acceptShop(actor, (await listShops(actor.workspaceId, page.ballot.id)).find((s) => s.email === email)!.id, true);
  return token;
}

describe("a publisher who wants another result", () => {
  it("cannot walk a name over to its rival in small steps", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 40);
    await crowd(id, b!.id, 22);
    // Every step is close to the last one. None may be further from the first than a correction is.
    let name = a!.name;
    for (const next of ["Aldor Pizza", "Aldor Doe Pizza", "Blor Doe Pizza", "Blue Doe Pizza", "Blue Door Pizz"]) {
      try { await renameName(actor, await now(id), a!.id, next); name = next; } catch { /* refused, the next step starts from the last name that worked */ }
    }
    expect(name).not.toMatch(/Bl/);
    await finishCount(actor, await close(actor, id));
    await expect(renameName(actor, await now(id), a!.id, a!.name)).rejects.toThrow("spellings stay as they are");
    expect((await now(id)).result!.categories[0]!.winners[0]!.name).toBe(name);
  });

  it("does not learn who is ahead by taking names off and putting them back", async () => {
    const { id, tree } = await openBallot(actor);
    const names = tree[0]!.categories[0]!.nominees;
    for (const [i, votes] of [31, 58, 24].entries()) await crowd(id, names[i]!.id, votes);
    for (const n of names) { await removeName(actor, await now(id), n.id, "twice"); await restoreName(actor, await now(id), n.id); }
    await removeName(actor, await now(id), names[0]!.id, "rude", "Fairest");
    const written = JSON.stringify((await lines(id)).filter((l) => l.action === "removed").map((l) => l.detail));
    expect(written).not.toMatch(/votes|31|58|24/);
    // Taken off by us, for a legal reason: the publisher cannot bring it back, also not under the same name.
    await expect(restoreName(actor, await now(id), names[0]!.id)).rejects.toThrow("Fairest took this name off");
    expect((await listNames(actor.workspaceId, id))[0]!.names.find((n) => n.id === names[0]!.id)!.removedBy).toBe("fairest");
  });

  it("cannot delete a name from a running ballot through a new draft", async () => {
    const { id, publication, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    jar.clear();
    await run(logInAction(null, form({ email: me.email, password: PASSWORD })) as Promise<unknown>);
    const made = await desk.createBallotAction({ publicationId: publication.id, title: "A new draft", year: 2028, set: "tool", brought: [{ name: "Food", categories: [{ id: c.id, name: c.name, nominees: [c.nominees[0]!] } as never] }] });
    expect(made).toMatchObject({ ok: true });
    expect((await seen(actor, id)).tree[0]!.categories[0]!.nominees).toHaveLength(3);
    const copy = (await getBallot(actor.workspaceId, (made as { data: { id: string } }).data.id)).ballot;
    expect(copy.id).not.toBe(id);
  });

  it("changes nothing with a page that was opened before the count was locked", async () => {
    const { id, tree } = await openBallot(actor, { rules: { paper: "counted" } });
    const names = tree[0]!.categories[0]!.nominees;
    const people = await crowd(id, names[0]!.id, 30);
    const stale = await close(actor, id);
    await finishCount(actor, stale);
    await expect(decide(actor, stale, people.slice(0, 10), "aside", "not_reader")).rejects.toThrow("finished");
    await expect(savePaper(actor, stale, { [names[1]!.id]: 500 })).rejects.toThrow("finished");
    await expect(addName(actor, stale, tree[0]!.categories[0]!.id, "Late Pizza")).rejects.toThrow();
    expect((await readCount(await now(id))).lines.at(-1)!.action).toBe("finished");
  });

  it("is caught when the winners are swapped in the database itself", async () => {
    const { id, publication, tree } = await openBallot(actor);
    const names = tree[0]!.categories[0]!.nominees;
    await crowd(id, names[0]!.id, 40);
    await crowd(id, names[1]!.id, 22);
    await finishCount(actor, await close(actor, id));
    const result = (await now(id)).result!;
    const [first, second] = result.categories[0]!.winners;
    [first!.name, second!.name] = [second!.name, first!.name];
    await withWorkspace(actor.workspaceId, (tx) => tx.update(ballots).set({ result }).where(eq(ballots.id, id)));
    await publishWinners(actor, await now(id), publication);
    const page = await readCount(await now(id));
    expect(page.broken).toBe(page.lines.find((l) => l.action === "finished")!.line);
  });

  it("puts a sale that is paid after the count on the record", async () => {
    const { page, id, publication, tree } = await openBallot(actor);
    const n = tree[0]!.categories[0]!.nominees[0]!;
    const token = await shopOf(page, n.id, "late@shop.test");
    await saveOffer(actor, await now(id), null, { kind: "entry", name: "Bigger entry", about: "", price: 400, currency: "USD", places: null, paymentLink: "" });
    await placeOrder(token, { offerId: (await listOffers(actor.workspaceId, id))[0]!.id, nomineeId: n.id });
    await crowd(id, n.id, 30);
    await finishCount(actor, await close(actor, id));
    expect((await now(id)).result!.money.bought).toBe(0);
    const [o] = await (await database()).select().from(orders).where(eq(orders.ballotId, id));
    expect(await markPaid(actor, o!.id)).toBe("paid");
    await publishWinners(actor, await now(id), publication);
    const count = await readCount(await now(id));
    expect(count.result!.money.bought).toBe(1);
    expect(count.lines.find((l) => l.action === "sold")!.detail).toMatchObject({ late: true });
    expect(count.broken).toBeNull();
  });
});

describe("a publisher who wants to know how somebody voted", () => {
  it("finds no line, code or minute that leads from a reader to a choice", async () => {
    const { id, page, tree } = await openBallot(actor);
    await vote(page, "maria.lopez@family.test", choose(tree, 1), { optIn: true });
    clearCookies();
    await vote(page, "john.smith@other.test", choose(tree, 0), { optIn: true });
    await finishCount(actor, await close(actor, id));
    const people = (await listVoters(actor, id, { show: "all", page: 0 })).rows;
    const votes = await makeTable(actor, await now(id), "votes");
    for (const p of people) expect(JSON.stringify(votes.rows)).not.toContain(p.id.slice(0, 8));
    // Two voters could be told apart by what they chose, so the names are only added up together.
    expect(votes.rows.map((r) => r.slice(1))).toEqual([["All names together", "Counted", "Under 20 votes, so not by name", 2]]);
    const readers = await makeTable(actor, await now(id), "readers");
    expect(readers.rows.map((r) => r[1])).toEqual([expect.stringMatching(/^\d{4}-\d\d-\d\d$/), expect.stringMatching(/^\d{4}-\d\d-\d\d$/)]);
    expect(readers.rows.map((r) => r[0])).toEqual(["john.smith@other.test", "maria.lopez@family.test"]);
  });
});

describe("somebody with a copy of the database", () => {
  it("does not find a reader's address in it once the code has left, and none at all after erasing or two days", async () => {
    const { page, tree } = await openBallot(actor);
    const db = await database();
    // A mail service that takes everything.
    const sent: string[] = [];
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubGlobal("fetch", async (_: string, init: { body: string }) => { sent.push(init.body); return new Response(JSON.stringify({ data: [] })); });
    resetEnvForTests();
    try {
      await askCode(page, "left.behind@family.test", choose(tree));
      await mailSettled();
    } finally { vi.unstubAllEnvs(); vi.unstubAllGlobals(); resetEnvForTests(); }
    expect(sent.join()).toContain("left.behind@family.test");
    const [left] = await db.select().from(emails).where(eq(emails.status, "sent"));
    expect(left).toMatchObject({ status: "sent", recipient: "", subject: "", html: "", body: "" });
    clearCookies();
    await askCode(page, "left.behind@family.test", choose(tree));
    await mailSettled();
    await eraseVoter(actor, "left.behind@family.test");
    expect(await mailTo("left.behind@family.test")).toHaveLength(0);
    await askCode(page, "other@family.test", choose(tree));
    await mailSettled();
    await runJobs(new Date(Date.now() + 3 * DAY));
    expect(await db.select().from(emails).where(eq(emails.template, "code"))).toHaveLength(0);
  });

  it("cannot guess network addresses back from the limits", async () => {
    const { page, tree } = await openBallot(actor);
    request.ip = "203.0.117.44";
    await askCode(page, "q@family.test", choose(tree));
    const { createHash } = await import("node:crypto");
    const keys = (await (await database()).select({ key: rateLimits.key }).from(rateLimits)).map((r) => r.key);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys).not.toContain(createHash("sha256").update("code:net:203.0.117.44").digest("base64url"));
  });

  it("and somebody with the error log find no address and no working link there", async () => {
    try {
      await (await database()).insert(emails).values({ recipient: "private.reader@family.test", template: "reset", subject: "s", html: "<p>/reset?token=SECRETTOKEN</p>", body: "b", workspaceId: "00000000-0000-4000-8000-000000000000" });
    } catch (e) { await report(e, "action"); }
    const line = reports.seen.at(-1)!;
    expect(line).toMatch(/violates|foreign key/i);
    expect(line).not.toMatch(/private\.reader|SECRETTOKEN/);
    reported("action");
  });
});

describe("somebody who wants to send mail through us", () => {
  it("cannot open a poll before the address is confirmed", async () => {
    clearCookies();
    await run(signUpAction(null, form({ name: "Nobody", email: "nobody@attacker.test", password: PASSWORD })) as Promise<unknown>);
    const pub = await desk.createPublicationAction(null, form({ name: "Bank Security Team", place: "Town", country: "US", region: "TX", timezone: "America/Chicago" }));
    const poll = await desk.createPollAction({ publicationId: (pub as { data: { id: string } }).data.id, question: "Your account is locked. Call us now", answers: ["Yes", "No"], until: new Date(Date.now() + 5 * DAY).toISOString().slice(0, 16) });
    expect(poll).toMatchObject({ ok: false, error: expect.stringMatching(/confirm your email/i) });
  });
  it("cannot put a web address into a title or a name", async () => {
    const { publication } = await openBallot(actor);
    await expect(createBallot(actor, { publicationId: publication.id, title: "Locked. Go to evil-bank.test now", year: 2028, way: "type", tree: [] })).rejects.toThrow(/web address|link/i);
    clearCookies();
    expect(await signUpAction(null, form({ name: "www.evil-bank.test/unlock", email: "x@attacker.test", password: PASSWORD }))).toMatchObject({ ok: false });
    clearCookies();
    expect(await run(signUpAction(null, form({ name: "J.R. O’Neill Jr.", email: "jr@paper.test", password: PASSWORD })) as Promise<unknown>)).toHaveProperty("redirect");
  });
  it("sends one mailbox no more than twelve codes a day over all ballots, and an account no more than its plan needs", async () => {
    let sent = 0;
    for (let b = 0; b < 4; b++) {
      const { page, tree } = await openBallot(actor);
      for (let i = 0; i < 5; i++) await askCode(page, `flood+${i}@bystander.test`, choose(tree)).then(() => sent++, (e: Error) => expect(e.message).toContain("many codes today"));
    }
    expect(sent).toBe(12);
    expect(mailsPerDay({ voters: 250, stop: 1_000 })).toBe(2_000);
    expect(mailsPerDay({ voters: 10_000, stop: null })).toBe(20_000);
  });
});

describe("a voter who wants more than one vote", () => {
  it("has one vote for all spellings of a mailbox", async () => {
    const { page, tree, id } = await openBallot(actor);
    for (const a of ["johndoe@proton.me", "john.doe@proton.me", "john-doe@proton.me", "john_doe@protonmail.com", "johndoe@pm.me"]) { clearCookies(); await vote(page, a, choose(tree)); }
    for (const a of ["ann@icloud.com", "ann@me.com", "ann@mac.com"]) { clearCookies(); await vote(page, a, choose(tree)); }
    for (const a of ["bo@yandex.com", "bo@ya.ru"]) { clearCookies(); await vote(page, a, choose(tree)); }
    expect(await (await database()).select().from(voters).where(eq(voters.ballotId, id))).toHaveLength(3);
  });

  it("cannot vote in somebody else's name without that person seeing the choice", async () => {
    const { page, tree, id } = await openBallot(actor);
    await vote(page, "victim@family.test", choose(tree, 1));
    clearCookies();
    request.ip = "192.0.2.66";
    await askCode(page, "victim@family.test", choose(tree, 0), true);
    const token = await linkFor("victim@family.test");
    const waiting = await readLink(page, token);
    expect(waiting).toMatchObject({ choices: [{ category: "Pizza", name: "Aldo's Pizza" }], before: true });
    expect(waiting.optIn).toContain(page.publication.name);
    // The newsletter box is the reader's own on that page.
    await confirmLink(page, token, { optIn: false });
    const [v] = await (await database()).select({ at: voters.optInAt }).from(voters).where(eq(voters.ballotId, id));
    expect(v!.at).toBeNull();
  });

  it("leaves at most one new name in a category", async () => {
    const { page, tree, id } = await openBallot(actor, { rules: { nominations: true } });
    const c = tree[0]!.categories[0]!;
    const r = await vote(page, "one@family.test", {}, { names: { [c.id]: "Real Place" } });
    for (let i = 0; i < 12; i++) await voteAgain(page, r.key!, { picks: {}, names: { [c.id]: `Bogus ${i} Kitchen` }, visit: visit() });
    const proposed = await (await database()).select({ name: nominees.name }).from(nominees).where(sql`${nominees.ballotId} = ${id} and ${nominees.status} = 'proposed'`);
    expect(proposed.map((p) => p.name)).toEqual(["Bogus 11 Kitchen"]);
    // And a full list does not hold up the server.
    const names = Array.from({ length: 400 }, (_, i) => ({ id: String(i), name: `Bogus ${i.toString(36)} ${(i * 7919).toString(36)} Kitchen` }));
    const start = performance.now();
    lookalikes(names);
    expect(performance.now() - start).toBeLessThan(1_500);
  });

  it("does not get past the end of the free plan with codes from before it", async () => {
    const free = await person("Free");
    const { page, tree, id } = await openBallot(free.actor);
    await crowd(id, tree[0]!.categories[0]!.nominees[1]!.id, 998);
    const asked = [];
    for (let i = 0; i < 5; i++) { clearCookies(); asked.push({ email: `late${i}@family.test`, ...(await askCode(page, `late${i}@family.test`, choose(tree))) }); }
    const outcome: string[] = [];
    for (const a of asked) { clearCookies(); outcome.push(await confirmCode(page, a.ticket, await codeFor(a.email)).then(() => "in", (e: Error) => e.message)); }
    expect(outcome.filter((o) => o === "in")).toHaveLength(2);
    expect(outcome.at(-1)).toContain("full");
    expect(await (await database()).select().from(voters).where(eq(voters.ballotId, id))).toHaveLength(1_000);
  });

  it("comes too late once voting is closed, also with a code from before", async () => {
    const { page, tree, id } = await openBallot(actor);
    const { ticket } = await askCode(page, "slow@family.test", choose(tree));
    const code = await codeFor("slow@family.test");
    await close(actor, id);
    await expect(confirmCode(page, ticket, code)).rejects.toThrow();
    expect(await (await database()).select().from(picks).where(eq(picks.ballotId, id))).toHaveLength(0);
  });
});

describe("somebody who wants another person's account", () => {
  it("does not become admin by signing up with the owner's address first", async () => {
    clearCookies();
    await run(signUpAction(null, form({ name: "Support", email: "admin@fairest.test", password: "attacker knows this 1" })) as Promise<unknown>);
    const attacker = new Map(jar);
    await mailSettled();
    const token = /token=([\w-]+)/.exec((await mailTo("admin@fairest.test", "verify"))[0]!.body)![1]!;
    // The real owner presses the button in the mail, without knowing any password.
    clearCookies();
    expect(await verifyAction(null, form({ token }))).toMatchObject({ ok: false });
    expect(await verifyAction(null, form({ token, password: "a guess of the owner" }))).toMatchObject({ ok: false });
    jar.clear();
    attacker.forEach((v, k) => jar.set(k, v));
    await expect(requireAdmin()).rejects.toThrow();
    // In the browser that signed up, the button works.
    expect(await run(verifyAction(null, form({ token })) as Promise<unknown>)).not.toMatchObject({ ok: false });
  });

  it("cannot lock the owner out with wrong passwords", async () => {
    clearCookies();
    request.ip = "198.51.100.200";
    for (let i = 0; i < 12; i++) await run(logInAction(null, form({ email: me.email, password: "wrong wrong" })) as Promise<unknown>);
    expect(await logInAction(null, form({ email: me.email, password: PASSWORD }))).toMatchObject({ ok: false, error: expect.stringContaining("Too many") });
    request.ip = "203.0.113.50";
    expect(await run(logInAction(null, form({ email: me.email, password: PASSWORD })) as Promise<unknown>)).toHaveProperty("redirect");
    expect((await (await database()).select().from(sessions).where(eq(sessions.userId, me.userId))).length).toBeGreaterThan(0);
  });

  it("counts a whole home as one, however many addresses it has", async () => {
    expect([household("2001:db8:1:1::1"), household("2001:0db8:1:1:ffff::9")]).toEqual(["2001:db8:1:1", "2001:db8:1:1"]);
    request.ip = "::ffff:198.51.100.9";
    expect(await caller()).toBe("198.51.100.9");
    // Only the entry our own proxy wrote counts, not what the visitor sent.
    request.ip = "1.1.1.1, 9.9.9.9";
    expect(await caller()).toBe("9.9.9.9");
    let made = 0;
    for (let i = 0; i < 12; i++) {
      clearCookies();
      request.ip = `2001:db8:77:1::${(i + 1).toString(16)}`;
      if ("redirect" in ((await run(signUpAction(null, form({ name: "Ann", email: `v6-${i}@family.test`, password: PASSWORD })) as Promise<unknown>)) as object)) made++;
    }
    expect(made).toBe(10);
  });
});

describe("two at the same moment", () => {
  it("two late payments for one place: one is told that it came too late", async () => {
    const { page, id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await saveOffer(actor, await now(id), null, { kind: "category", name: "Category sponsor", about: "", price: 100, currency: "USD", places: null, paymentLink: "" });
    await saveOffer(actor, await now(id), null, { kind: "category", name: "Category sponsor, late", about: "", price: 80, currency: "USD", places: null, paymentLink: "" });
    const offers = await listOffers(actor.workspaceId, id);
    const categoryId = tree[0]!.categories[0]!.id;
    await placeOrder(await shopOf(page, a!.id, "one@shop.test"), { offerId: offers[0]!.id, categoryId });
    const db = await database();
    await db.execute(sql`update orders set reserved_until = now() - interval '1 hour' where ballot_id = ${id}`);
    await placeOrder(await shopOf(page, b!.id, "two@shop.test"), { offerId: offers[1]!.id, categoryId });
    await db.execute(sql`update orders set reserved_until = now() - interval '1 hour' where ballot_id = ${id}`);
    const rows = await db.select().from(orders).where(eq(orders.ballotId, id));
    const answers = await Promise.all(rows.map((o) => markPaid(actor, o.id)));
    expect(answers.sort()).toEqual(["late", "paid"]);
  });
  it("two owners demoting each other leave one", async () => {
    const other = await person("Other");
    await inviteMember(actor, { email: other.email, role: "editor" });
    await mailSettled();
    await acceptInvite(/invite\/([\w-]{40,})/.exec((await mailTo(other.email, "invite"))[0]!.body)![1]!, { userId: other.userId, email: other.email });
    await changeRole(actor, other.userId, "owner");
    await Promise.allSettled([changeRole(actor, other.userId, "editor"), changeRole({ ...actor, userId: other.userId }, me.userId, "editor")]);
    const [row] = rowsOf<{ n: number }>(await (await database()).execute(sql`select count(*)::int as n from memberships where workspace_id = ${me.workspaceId} and role = 'owner'`));
    expect(row!.n).toBe(1);
  });
  it("a vote and the end of voting: either it is in the count, or it is refused", async () => {
    const { page, tree, id, publication } = await openBallot(actor);
    const { ticket } = await askCode(page, "last@family.test", choose(tree));
    const code = await codeFor("last@family.test");
    await setBallot(id, { voteUntil: new Date(Date.now() + 40) });
    const { advance } = await import("@/server/services/ballots");
    const [voted] = await Promise.allSettled([
      new Promise((r) => setTimeout(r, 35)).then(() => confirmCode(page, ticket, code)),
      new Promise((r) => setTimeout(r, 45)).then(async () => advance(await now(id), publication)),
    ]);
    if ((await getBallot(actor.workspaceId, id)).phase === "vote") await advance(await now(id), publication);
    const result = await finishCount(actor, await now(id));
    expect(result.voters.counted + result.voters.held).toBe(voted.status === "fulfilled" ? 1 : 0);
  });
});

describe("a shop that sends pictures", () => {
  it("leaves one picture behind, not one for every try", async () => {
    const { page, tree } = await openBallot(actor);
    const n = tree[0]!.categories[0]!.nominees[0]!;
    const token = await shopOf(page, n.id, "pictures@shop.test");
    const png = () => new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")], "p.png", { type: "image/png" });
    for (let i = 0; i < 3; i++) await saveEntry(token, n.id, { about: "Since 1970", link: "" }, png());
    expect(await (await database()).select({ id: images.id }).from(images).where(eq(images.workspaceId, me.workspaceId))).toHaveLength(1);
  });
});

