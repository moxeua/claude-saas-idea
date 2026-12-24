import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { logInAction } from "@/app/(auth)/actions";
import { nearest } from "@/lib/names";
import { database } from "@/server/db/client";
import { emails, nominees, picks, rateLimits, rises, voters } from "@/server/db/schema";
import { mailSettled } from "@/server/email/send";
import { resetEnvForTests } from "@/server/env";
import { createPoll, createPublication, getBallot, publishWinners, saveTree, updatePublication } from "@/server/services/ballots";
import { decide, finishCount, judgeBallot, listVoters } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { eraseVoter, makeTable } from "@/server/services/exports";
import { askFirstPlaces, listLooks, settleLook } from "@/server/services/looks";
import { addName, removeName, renameName, restoreName } from "@/server/services/names";
import { vaultOf } from "@/server/services/public";
import { claimShop } from "@/server/services/selling";
import { answerLook, lookLink, requestCode } from "@/server/services/voting";
import { updateWorkspace, type Actor } from "@/server/services/workspaces";
import { clearCookies, close, crowd, DAY, mailTo, openBallot, paidPlan, PASSWORD, person, request, seen, setBallot, visit, vote } from "./helpers";
import { reports } from "./request";

/**
 * The second security review went after the promise itself: what can the people who run a vote find out or bend, with mailboxes of their own and
 * the buttons they have? Everything here worked once. Each test plays it again and must fail to get through.
 */
let actor: Actor;
let me: Awaited<ReturnType<typeof person>>;
beforeEach(async () => { clearCookies(); request.ip = "203.0.113.7"; me = await person(); await paidPlan(me.workspaceId, "county"); actor = me.actor; });
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;
const signOf = (voter: string) => new URL(lookLink(voter)).searchParams.get("s")!;
const answered = { lookAnswer: true, lookAnsweredAt: new Date(Date.now() - 2 * DAY) };
type Open = Awaited<ReturnType<typeof openBallot>>;
const ask = (x: Pick<Open, "page" | "tree">, email: string) => { const c = x.tree[0]!.categories[0]!; return requestCode(x.page, email, { picks: { [c.id]: c.nominees[0]!.id }, names: {}, visit: visit() }, { optIn: false, shared: false }); };

/** Voters with everything the checks look at. */
async function traced(id: string, categoryId: string, nomineeId: string, n: number, over: { shape?: string; domain?: string; country?: string } = {}): Promise<string[]> {
  const db = await database();
  const country = over.country ?? "US";
  const zone = country === "US" ? "America/Chicago" : "Asia/Manila";
  const rows = await db.insert(voters).values(Array.from({ length: n }, (_, i) => {
    const at = Date.now() - 60_000 - ((i * 7919) % 2400) * 1000;
    return { workspaceId: actor.workspaceId, ballotId: id, phase: "vote" as const, emailCode: randomUUID(), receipt: randomUUID(), country, region: "TX", createdAt: new Date(at), trace: { opened: at - 90_000, activeMs: 40_000, mail: { box: "", domain: over.domain ? `${over.domain}${i % 3}.test` : "gmail.com", shape: over.shape ?? "aaaaa.aaaaa", throwaway: false }, net: { address: randomUUID(), country, region: "TX", zone, hosting: false }, device: { id: randomUUID(), look: randomUUID(), zone } } };
  })).returning({ id: voters.id });
  await db.insert(picks).values(rows.map((v) => ({ workspaceId: actor.workspaceId, ballotId: id, voterId: v.id, categoryId, nomineeId, day: "2000-01-01" })));
  return rows.map((r) => r.id);
}
const states = async (ids: string[]) => (await (await database()).select({ id: voters.id, s: voters.status, r: voters.reasons }).from(voters).where(inArray(voters.id, ids))).sort((a, b) => (a.id < b.id ? -1 : 1)).map((v) => `${v.s} ${v.r.map((f) => f.reason)}`);

describe("staff with mailboxes of their own, who want to know who is ahead", () => {
  it("see no answers to a question while answers can still move them", async () => {
    const { id, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    const own: string[] = [];
    for (const [i, n] of c.nominees.entries()) own.push((await crowd(id, n.id, [44, 61, 37][i]!, "counted", true))[0]!);
    await close(actor, id);
    await askFirstPlaces(actor, await now(id));
    const read = async () => JSON.stringify((await listLooks(actor, id, "first"))[0]!.look);
    const before = await read();
    for (const v of own) { await answerLook(v, signOf(v), true); expect(await read()).toBe(before); }
    // Once the two days are over the numbers show, and an answer that comes later does not move them.
    await (await database()).update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.ballotId, id));
    const after = await read();
    for (const v of own) await answerLook(v, signOf(v), false);
    expect(await read()).toBe(after);
  });

  it("learn nothing from who got the mail: every name has the same share", async () => {
    const { id, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    const groups: string[][] = [];
    for (const [i, n] of c.nominees.entries()) groups.push(await crowd(id, n.id, [500, 400, 300][i]!, "counted", true));
    await close(actor, id);
    await askFirstPlaces(actor, await now(id));
    const db = await database();
    const shares = await Promise.all(groups.map(async (g) => (await db.select({ at: voters.lookAskedAt }).from(voters).where(inArray(voters.id, g))).filter((v) => v.at).length / g.length));
    // 150 of the 500 in first place is 30%. The others are drawn by the same lot.
    expect(shares[0]).toBeCloseTo(0.3, 5);
    for (const s of shares) expect(Math.abs(s - 0.3)).toBeLessThan(0.17);
  });

  it("learn nothing from the checks while people vote, also not by taking names off and putting them back", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b, d] = tree[0]!.categories[0]!.nominees;
    const c = tree[0]!.categories[0]!.id;
    await traced(id, c, a!.id, 60);
    await traced(id, c, b!.id, 220);
    // The same fifteen odd mailboxes on a small name and on a big one. The checks may not tell the two apart.
    const small = await traced(id, c, a!.id, 15, { shape: "aaaaa999", domain: "own" });
    const big = await traced(id, c, b!.id, 15, { shape: "aaaaaa999", domain: "own" });
    const strangers = await traced(id, c, d!.id, 40, { country: "PH" });
    await judgeBallot(await now(id));
    expect(await states(small)).toEqual(await states(big));
    const before = await states(strangers);
    for (const n of [a!, d!]) {
      await removeName(actor, await now(id), n.id, "twice");
      await judgeBallot(await now(id));
      expect(await states(strangers)).toEqual(before);
      await restoreName(actor, await now(id), n.id);
    }
    // When voting has closed, all checks run, once.
    await close(actor, id);
    expect((await states(strangers)).every((s) => s.startsWith("check") || s.startsWith("aside"))).toBe(true);
  });
});

describe("staff who want another result than readers see", () => {
  /** Sixty bought votes for the first name, fifty real ones for the second, asked three days ago. */
  async function boughtFirst() {
    const made = await openBallot(actor);
    const [a, b] = made.tree[0]!.categories[0]!.nominees;
    const bought = await crowd(made.id, a!.id, 60, "counted", true);
    const real = await crowd(made.id, b!.id, 50, "counted", true);
    await close(actor, made.id);
    await askFirstPlaces(actor, await now(made.id));
    const db = await database();
    await db.update(voters).set(answered).where(inArray(voters.id, real.slice(0, 30)));
    await db.update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.ballotId, made.id));
    return { ...made, bought, real, look: (await listLooks(actor, made.id, "first"))[0]! };
  }
  it("cannot take back what a second look set aside", async () => {
    const { id, bought, look } = await boughtFirst();
    expect(await settleLook(actor, await now(id), look.id, "aside")).toBe(60);
    for (const [what, why] of [["undo", ""], ["keep", "known"], ["aside", "pattern"]] as const) await expect(decide(actor, await now(id), bought, what, why)).rejects.toThrow("did not confirm");
    expect((await finishCount(actor, await now(id))).voters).toMatchObject({ counted: 50, aside: 60 });
  });
  it("cannot shield votes from a second look by keeping them first", async () => {
    const { id, bought, look } = await boughtFirst();
    // They count anyway, so there is nothing to keep, and no line that says so.
    expect(await decide(actor, await now(id), bought, "keep", "known")).toBe(0);
    expect(await settleLook(actor, await now(id), look.id, "aside")).toBe(60);
  });
  it("cannot hide bought mailboxes by erasing them before the question goes out", async () => {
    const { id, publication, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    const [a, b] = c.nominees;
    const db = await database();
    const vault = await vaultOf(actor.workspaceId);
    const list = Array.from({ length: 40 }, (_, i) => `bought${i}@market.test`);
    for (const address of list) {
      const [v] = await db.insert(voters).values({ workspaceId: actor.workspaceId, ballotId: id, phase: "vote", emailCode: vault.fingerprint(`${id}:mail:${address}`), email: vault.sealJson(address, `voter:${id}`), receipt: randomUUID() }).returning({ id: voters.id });
      await db.insert(picks).values({ workspaceId: actor.workspaceId, ballotId: id, voterId: v!.id, categoryId: c.id, nomineeId: a!.id, day: "2000-01-01" });
    }
    const real = [...(await crowd(id, a!.id, 20, "counted", true)), ...(await crowd(id, b!.id, 45, "counted", true))];
    await close(actor, id);
    for (const address of list) await eraseVoter(actor, address);
    await askFirstPlaces(actor, await now(id));
    await db.update(voters).set(answered).where(inArray(voters.id, real.filter((_, i) => i % 2 === 0)));
    await db.update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.ballotId, id));
    const [look] = await listLooks(actor, id, "first");
    expect(look!.look).toMatchObject({ asked: 60, yes: 10, says: "fewer" });
    expect(await settleLook(actor, await now(id), look!.id, "aside")).toBe(50);
    await finishCount(actor, await now(id));
    await publishWinners(actor, await now(id), publication);
    expect((await readCount(await now(id))).lines.filter((l) => l.action === "erased")).toHaveLength(40);
  });
  it("cannot move the paper to another country for the closing minute, so that votes from there look local", async () => {
    const { id, publication, tree } = await openBallot(actor);
    const c = tree[0]!.categories[0]!;
    await traced(id, c.id, c.nominees[1]!.id, 90);
    const bought = await traced(id, c.id, c.nominees[0]!.id, 90, { country: "PH" });
    const same = { name: publication.name, place: "Harborton", timezone: publication.timezone, color: "#1b3fc4", website: "", replyTo: "" };
    await expect(updatePublication(actor, publication.id, { ...same, country: "PH", region: "" })).rejects.toThrow("The checks use them");
    await expect(updatePublication(actor, publication.id, { ...same, country: "US", region: "OH" })).rejects.toThrow("The checks use them");
    await updatePublication(actor, publication.id, { ...same, country: "US", region: "TX", name: "Harborton Daily" });
    await close(actor, id);
    expect((await states(bought)).filter((s) => s.startsWith("counted"))).toHaveLength(0);
  });
  it("cannot bring back a name that Fairest took off through the list or by renaming another", async () => {
    const { id, tree } = await openBallot(actor);
    await setBallot(id, { voteFrom: new Date(Date.now() + 3 * DAY), openedAt: null });
    const c = tree[0]!.categories[0]!;
    const bad = c.nominees[0]!;
    await removeName(actor, await now(id), bad.id, "asked", "Fairest");
    const again = tree.map((g) => ({ ...g, categories: g.categories.map((x) => (x.id === c.id ? { ...x, nominees: [...x.nominees.filter((n) => n.id !== bad.id), { name: bad.name }] } : x)) }));
    await expect(saveTree(actor, await now(id), again)).rejects.toThrow("Fairest took this name off");
    await addName(actor, await now(id), c.id, "Some Other Place");
    const [other] = await (await database()).select().from(nominees).where(and(eq(nominees.categoryId, c.id), eq(nominees.name, "Some Other Place")));
    await expect(renameName(actor, await now(id), other!.id, bad.name)).rejects.toThrow("Fairest took this name off");
  });
});

describe("staff who want to know how one reader voted", () => {
  it("cannot put the reader into a group with voters they know, and read the rest", async () => {
    const { id, page, tree } = await openBallot(actor);
    const [pizza, coffee, bakery] = tree[0]!.categories;
    for (const c of tree[0]!.categories) for (const n of c.nominees) await crowd(id, n.id, 20, "counted", true);
    const nine = await crowd(id, pizza!.nominees[2]!.id, 9, "counted", true);
    await vote(page, "mayor@townhall.test", { [pizza!.id]: pizza!.nominees[1]!.id, [coffee!.id]: coffee!.nominees[0]!.id, [bakery!.id]: bakery!.nominees[2]!.id });
    await eraseVoter(actor, "mayor@townhall.test");
    const rows = [];
    for (let p = 0; p < 6; p++) rows.push(...(await listVoters(actor, id, { show: "all", page: p })).rows);
    const target = rows.find((r) => r.who === "erased")!;
    await close(actor, id);
    await decide(actor, await now(id), [...nine, target.id], "aside", "not_reader");
    await finishCount(actor, await now(id));
    const t = await makeTable(actor, await now(id), "votes");
    expect(t.rows.filter((r) => r[2] !== "Counted").map((r) => [r[0], r[1], r[4]])).toEqual([["All categories", "", 12]]);
  });
  it("cannot watch new names and new newsletter readers side by side", async () => {
    const { id, page, tree } = await openBallot(actor, { rules: { nominations: true } });
    const c = tree[0]!.categories[0]!;
    await vote(page, "maria.lopez@family.test", {}, { names: { [c.id]: "Blue Door Pizza" }, optIn: true });
    await expect(makeTable(actor, await now(id), "readers")).rejects.toThrow("when nominations have closed");
    await setBallot(id, { nominateUntil: new Date(Date.now() - 1000) });
    expect((await makeTable(actor, await now(id), "readers")).rows).toHaveLength(1);
  });
});

describe("somebody who wants to use or stop our mail", () => {
  it("cannot write a message with a web address to strangers, also not with a website that is said to be their own", async () => {
    const free = await person("Free");
    const base = { place: "Town", country: "US", region: "TX", timezone: "America/Chicago", website: "https://evil-bank.test" };
    await expect(createPublication(free.actor, { ...base, name: "Locked. Go to evil-bank.test" })).rejects.toThrow("web address");
    await expect(updateWorkspace(free.actor, "www.evil-bank.test/unlock")).rejects.toThrow("web address");
    const p = await createPublication(free.actor, { ...base, name: "Harborton.com" });
    const until = new Date(Date.now() + 5 * DAY).toISOString().slice(0, 16);
    for (const question of ["Locked. Go to evil-bank.test now", "Locked. Go to Harborton.com now"]) await expect(createPoll(free.actor, { publicationId: p.id, question, answers: ["Yes", "No"], until })).rejects.toThrow("web addresses");
    const { id, tree } = await openBallot(actor);
    await setBallot(id, { voteFrom: new Date(Date.now() + 3 * DAY), openedAt: null });
    await expect(addName(actor, await now(id), tree[0]!.categories[0]!.id, "your account at www.evil-bank.test/unlock")).rejects.toThrow("without a web address");
    // A business can be called like a website. In a mail it is no link.
    await addName(actor, await now(id), tree[0]!.categories[0]!.id, "Flowers.com");
    const s = await seen(actor, id);
    await claimShop(s.page, s.page.groups[0]!.categories[0]!.nominees.find((n) => n.name === "Flowers.com")!.id, { contact: "Sam", email: "owner@flowers.test" });
    await mailSettled();
    const [m] = await mailTo("owner@flowers.test", "claimConfirm");
    expect(`${m!.subject} ${m!.html} ${m!.body}`).not.toContain("Flowers.com");
    expect(m!.body).toContain("Flowers.\u200bcom");
  });
  it("gets fifty codes from one connection when none of them is ever used", async () => {
    const made = await openBallot(actor);
    for (let i = 0; i < 50; i++) await ask(made, `stranger${i}@bystander.test`);
    await expect(ask(made, "stranger50@bystander.test")).rejects.toThrow("hardly any were used");
    request.ip = "198.51.100.20";
    await ask(made, "reader@family.test");
  });
  it("cannot stop the vote of another paper, or of a reader, by asking for codes", async () => {
    vi.stubEnv("MAILS_PER_DAY", "30");
    resetEnvForTests();
    await (await database()).delete(rateLimits);
    try {
      const other = await person("Other");
      await paidPlan(other.workspaceId, "county");
      const mine = await openBallot(actor);
      const theirs = await openBallot(other.actor);
      const n = theirs.page.groups[0]!.categories[0]!.nominees[0]!.id;
      let sent = 0;
      for (let i = 0; i < 30; i++) { request.ip = `2001:db8:5:${(i + 1).toString(16)}::1`; await ask(theirs, `nobody${i}@made-up.test`).then(() => sent++, () => 0); }
      // Mails to businesses count too.
      await expect(claimShop(theirs.page, n, { contact: "Sam", email: "stranger@bystander.test" })).rejects.toThrow("Too many codes");
      expect(sent).toBe(18);
      request.ip = "198.51.100.77";
      await ask(mine, "honest@family.test");
      // Five codes to a reader's mailbox from somewhere else do not use up the reader's own five.
      request.ip = "192.0.2.66";
      for (let i = 0; i < 5; i++) await ask(mine, "voter@family.test");
      await expect(ask(mine, "voter@family.test")).rejects.toThrow("Five codes went");
      request.ip = "198.51.100.20";
      await ask(mine, "voter@family.test");
      await mailSettled();
      expect(await (await database()).select().from(emails).where(eq(emails.recipient, "voter@family.test"))).toHaveLength(6);
    } finally {
      reports.seen = [];
      vi.unstubAllEnvs();
      resetEnvForTests();
    }
  });
});

describe("somebody who wants to be in the way", () => {
  it("cannot lock out an owner who has signed in from this browser before, with any number of connections", { timeout: 60_000 }, async () => {
    // The counters start again every quarter of an hour, so the test stands at the start of one.
    vi.useFakeTimers({ toFake: ["Date"], now: Math.floor(Date.now() / 900_000) * 900_000 + 1_000 });
    const form = (password: string) => { const f = new FormData(); f.set("email", me.email); f.set("password", password); return f; };
    const enter = (password: string) => (logInAction(null, form(password)) as Promise<unknown>).catch((e: { digest?: string }) => String(e.digest));
    expect(await enter(PASSWORD)).toContain("NEXT_REDIRECT");
    const { jar } = await import("./request");
    const browser = new Map(jar);
    jar.clear();
    for (let i = 0; i < 200; i++) { request.ip = `2001:db8:9:${(1 + Math.floor(i / 10)).toString(16)}::1`; await enter("wrong wrong"); }
    request.ip = "203.0.113.50";
    expect(await enter(PASSWORD)).toMatchObject({ ok: false });
    for (const [k, v] of browser) jar.set(k, v);
    expect(await enter(PASSWORD)).toContain("NEXT_REDIRECT");
    vi.useRealTimers();
  });
  it("cannot hold up the server with a long list of advertisers", () => {
    const word = (i: number) => `${(i * 7919 + 13).toString(36)} ${(i * 104729).toString(36)}`;
    const names = Array.from({ length: 1_000 }, (_, i) => `Shop ${word(i)}`);
    const list = Array.from({ length: 5_000 }, (_, i) => `Firm ${word(i + 5_000)}`);
    const start = performance.now();
    nearest(names, list);
    expect(performance.now() - start).toBeLessThan(1_500);
  });
});
