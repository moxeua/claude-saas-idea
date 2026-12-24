import { and, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { database, withWorkspace } from "@/server/db/client";
import { emails, picks, rises, voters } from "@/server/db/schema";
import { advance, extendVoting, getBallot, publishWinners, runAgain, saveSetup, readTree } from "@/server/services/ballots";
import { saveAdvertisers } from "@/server/services/advertisers";
import { decide, decideHeld, finishCount, listVoters, progress, savePaper } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { askFirstPlaces, askRest, askSecondLook, listLooks, settleLook } from "@/server/services/looks";
import { makeTable, TABLES, type TableName } from "@/server/services/exports";
import { removeName, restoreName } from "@/server/services/names";
import { startPractice, practiceTruth } from "@/server/services/practice";
import { brokenAt, readRecord } from "@/server/services/record";
import { answerLook, readLookLink } from "@/server/services/voting";
import type { Actor } from "@/server/services/workspaces";
import { toLocal } from "@/lib/dates";
import { clearCookies, close, connectBilling, crowd, DAY, mailTo, openBallot, paidPlan, person, setBallot, setWorkspace, vote } from "./helpers";

let actor: Actor;
beforeEach(async () => {
  clearCookies();
  const p = await person();
  await paidPlan(p.workspaceId, "county");
  actor = p.actor;
});
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;

describe("counting", () => {
  it("AC42 the winners equal the counted totals, and ties share a place", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b, c] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 30);
    await crowd(id, b!.id, 30);
    await crowd(id, c!.id, 12);
    await crowd(id, c!.id, 40, "aside");
    const result = await finishCount(actor, await close(actor, id));
    const first = result.categories.find((x) => x.id === tree[0]!.categories[0]!.id)!;
    expect(first.winners.map((w) => [w.name, w.place, w.votes])).toEqual([[a!.name, 1, 30], [b!.name, 1, 30], [c!.name, 3, 12]]);
    expect(result.voters).toEqual({ counted: 72, held: 0, aside: 40 });
  });

  it("AC18 and AC41 the winners need a finished count, and stay hidden until they are published", async () => {
    const { id, publication, tree } = await openBallot(actor);
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 25);
    await expect(publishWinners(actor, await now(id), publication)).rejects.toThrow("Finish the count first");
    await expect(finishCount(actor, await now(id))).rejects.toThrow();
    await finishCount(actor, await close(actor, id));
    await expect(finishCount(actor, await now(id))).rejects.toThrow();
    // Finished is not public.
    expect((await readCount(await now(id))).result).toBeNull();
    await publishWinners(actor, await now(id), publication);
    expect((await readCount(await now(id))).result).not.toBeNull();
  });

  it("AC41 over the plan the winners wait for the plan, except on County", async () => {
    const { id, publication, tree } = await openBallot(actor);
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 300);
    await crowd(id, tree[0]!.categories[0]!.nominees[1]!.id, 300, "aside");
    await finishCount(actor, await close(actor, id));
    await setWorkspace(actor.workspaceId, { plan: "free", billingStatus: "none" });
    const disconnect = connectBilling();
    await expect(publishWinners(actor, await now(id), publication)).rejects.toThrow("300 readers voted this year, and the Free plan covers 250");
    await paidPlan(actor.workspaceId, "town");
    await publishWinners(actor, await now(id), publication);
    disconnect();
  });

  it("AC41 holds no winners back while there is no plan to buy", async () => {
    const { id, publication, tree } = await openBallot(actor);
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 300);
    await finishCount(actor, await close(actor, id));
    await setWorkspace(actor.workspaceId, { plan: "free", billingStatus: "none" });
    await publishWinners(actor, await now(id), publication);
    expect((await readCount(await now(id))).result!.voters.counted).toBe(300);
  });

  it("AC61 a small category prints no numbers", async () => {
    const { id, publication, tree } = await openBallot(actor, { rules: { showVotes: true } });
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 19);
    await crowd(id, tree[0]!.categories[1]!.nominees[0]!.id, 20);
    await finishCount(actor, await close(actor, id));
    await publishWinners(actor, await now(id), publication);
    const page = await readCount(await now(id));
    const [small, big] = [0, 1].map((i) => page.result!.categories.find((c) => c.id === tree[0]!.categories[i]!.id)!);
    expect(small).toMatchObject({ votes: -1, winners: [{ votes: -1 }] });
    expect(big).toMatchObject({ votes: 20, winners: [{ votes: 20 }] });
  });

  it("AC32 a staff decision moves the totals and is written down with its listed reason", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 25);
    const held = await crowd(id, b!.id, 26, "check");
    const ballot = await close(actor, id);
    await expect(decide(actor, ballot, held.slice(0, 1), "keep", "because I like them")).rejects.toThrow();
    expect(await decide(actor, ballot, held.slice(0, 6), "keep", "known")).toBe(6);
    expect(await decideHeld(actor, ballot, "keep", "household")).toBe(20);
    expect((await progress(actor.workspaceId, id)).voters).toMatchObject({ counted: 51, held: 0, aside: 0 });
    const result = await finishCount(actor, ballot);
    expect(result.categories[0]!.winners[0]!.name).toBe(b!.name);
    // AC20: listed reasons only.
    const page = await readCount(await now(id));
    expect(page.staff).toEqual({ kept: 26, aside: 0 });
    expect(page.lines.filter((l) => l.action === "kept").map((l) => l.detail)).toEqual([expect.objectContaining({ voters: 6 }), expect.objectContaining({ voters: 20 })]);
    expect(page.broken).toBeNull();
    // Names of other businesses never leave the desk through the record.
    const text = JSON.stringify(page.lines);
    for (const n of tree[0]!.categories.flatMap((c) => c.nominees)) expect(text).not.toContain(n.name);
    expect(result.staff).toMatchObject({ kept: 26 });
    expect(result.staff.places).toBeGreaterThan(0);
  });

  it("AC23 a changed or missing line of the record is found", async () => {
    const { id, tree } = await openBallot(actor);
    await crowd(id, tree[0]!.categories[0]!.nominees[0]!.id, 3);
    await finishCount(actor, await close(actor, id));
    const lines = await withWorkspace(actor.workspaceId, (tx) => readRecord(tx, id));
    expect(lines.length).toBeGreaterThan(3);
    expect(brokenAt(id, lines)).toBeNull();
    expect(brokenAt(id, lines.map((l, i) => (i === 1 ? { ...l, who: "Somebody" } : l)))).toBe(lines[1]!.line);
    expect(brokenAt(id, lines.filter((_, i) => i !== 1))).not.toBeNull();
    expect(brokenAt(id, lines.map((l, i) => (i === 2 ? { ...l, at: new Date(l.at.getTime() + 1000) } : l)))).toBe(lines[2]!.line);
  });

  it("AC40 paper votes are shown apart, and only count when the rule said so beforehand", async () => {
    for (const paper of ["none", "shown", "counted"] as const) {
      const { id, tree } = await openBallot(actor, { rules: { paper } });
      const [a, b] = tree[0]!.categories[0]!.nominees;
      await crowd(id, a!.id, 25);
      await crowd(id, b!.id, 22);
      const ballot = await close(actor, id);
      if (paper === "none") {
        await expect(savePaper(actor, ballot, { [b!.id]: 10 })).rejects.toThrow();
        await setBallot(id, { finishedAt: new Date() });
        continue;
      }
      await savePaper(actor, ballot, { [b!.id]: 10 });
      const result = await finishCount(actor, ballot);
      const first = result.categories.find((c) => c.id === tree[0]!.categories[0]!.id)!.winners[0]!;
      expect(first.name).toBe(paper === "counted" ? b!.name : a!.name);
      expect(result.paper.places).toBe(paper === "counted" ? 2 : 0);
      expect(result.paper.votes).toBe(10);
    }
  });

  it("AC21 the advertiser list closes when voting opens", async () => {
    const { id, publication } = await openBallot(actor);
    await expect(saveAdvertisers(actor, await now(id), "Aldo's Pizza")).rejects.toThrow();
    await setBallot(id, { openedAt: null, voteFrom: new Date(Date.now() + DAY) });
    expect(await saveAdvertisers(actor, await now(id), "Aldo's Pizza\nSomebody else\naldos pizza")).toBe(2);
    await setBallot(id, { voteFrom: new Date(Date.now() - 1000) });
    await advance(await now(id), publication);
    await expect(saveAdvertisers(actor, await now(id), "")).rejects.toThrow();
  });

  it("AC29 rules lock when voting opens, and the end only moves later", async () => {
    const { id, publication } = await openBallot(actor);
    const ballot = await now(id);
    const local = (d: Date) => toLocal(d, publication.timezone);
    await expect(extendVoting(actor, ballot, publication, local(new Date(ballot.voteUntil!.getTime() - DAY)))).rejects.toThrow("later");
    await extendVoting(actor, ballot, publication, local(new Date(ballot.voteUntil!.getTime() + 2 * DAY)));
    expect((await now(id)).voteUntil!.getTime()).toBeGreaterThan(ballot.voteUntil!.getTime());
    const line = (await readCount(await now(id))).lines.at(-1)!;
    expect(line.action).toBe("date");
    expect(line.detail).toMatchObject({ which: "voting_ends", from: expect.any(String), to: expect.any(String) });
    const before = (await now(id)).rules;
    await saveSetup(actor, await now(id), publication, { title: "Best of Harborton", intro: "", slug: "", rules: { ...before, places: 1, frequency: "daily", showBought: false }, dates: { nominateFrom: "", nominateUntil: "", voteFrom: "", voteUntil: "" } }).catch(() => null);
    expect((await now(id)).rules).toEqual(before);
    await close(actor, id);
    await expect(extendVoting(actor, await now(id), publication, local(new Date(Date.now() + 9 * DAY)))).rejects.toThrow();
  });

  it("a removed name leaves its votes on their own line", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 30);
    await crowd(id, b!.id, 21);
    await expect(removeName(actor, await now(id), a!.id, "")).rejects.toThrow();
    await removeName(actor, await now(id), a!.id, "closed");
    await restoreName(actor, await now(id), a!.id);
    await removeName(actor, await now(id), a!.id, "closed");
    const ballot = await close(actor, id);
    await expect(removeName(actor, ballot, b!.id, "closed")).rejects.toThrow();
    const result = await finishCount(actor, ballot);
    expect(result.votes).toEqual({ counted: 21, held: 0, aside: 0, removed: 30 });
    expect(result.categories[0]!.winners.map((w) => w.name)).toEqual([b!.name]);
  });

  it("AC46 next year's draft has the categories and first places, and no votes", async () => {
    const { id, publication, tree } = await openBallot(actor, { title: "Best of Harborton 2027" });
    await crowd(id, tree[0]!.categories[0]!.nominees[1]!.id, 30);
    await finishCount(actor, await close(actor, id));
    await publishWinners(actor, await now(id), publication);
    const next = await runAgain(actor, await now(id));
    expect(await now(next)).toMatchObject({ title: "Best of Harborton 2028", year: 2028, publishedAt: null, copiedFrom: id });
    const copy = await readTree(actor.workspaceId, next);
    expect(copy[0]!.categories.map((c) => [c.name, c.nominees.map((n) => n.name)])).toEqual([["Pizza", ["Blue Door Pizza"]], ["Coffee", []], ["Bakery", []]]);
    expect((await progress(actor.workspaceId, next)).votes).toBe(0);
    // Without a year in the title, two ballots would look the same in the list.
    await setBallot(id, { title: "Harborton Favorites" });
    expect((await now(await runAgain(actor, await now(id)))).title).toMatch(/^Harborton Favorites 20\d\d$/);
  });
});

describe("AC62 sealed standings", () => {
  it("nothing tells staff what was picked or who leads before the count is finished", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 31);
    const one = await crowd(id, b!.id, 7, "check");
    const check = async () => {
      const ballot = await now(id);
      const answers: unknown[] = [await listVoters(actor, id, { show: "all", page: 0 }), await progress(actor.workspaceId, id), await listLooks(actor, id, "rise"), await readCount(ballot)];
      for (const t of Object.keys(TABLES) as TableName[]) {
        if (t === "winners" || t === "votes") await expect(makeTable(actor, ballot, t)).rejects.toThrow("sealed");
        else answers.push(await makeTable(actor, ballot, t));
      }
      const text = JSON.stringify(answers);
      expect(text).not.toContain(a!.id);
      expect(text).not.toContain(b!.id);
      expect(text).not.toContain("nomineeId");
      return answers;
    };
    await check();
    const ballot = await close(actor, id);
    await check();
    // Keeping and setting aside one voter does not give away a place either.
    const before = JSON.stringify((await check())[2]);
    await decide(actor, ballot, one.slice(0, 1), "keep", "known");
    expect(JSON.stringify((await check())[2])).toBe(before);
    await decide(actor, ballot, one.slice(0, 1), "undo", "");
    expect(ballot.result).toBeNull();
    // A seller sees neither voters nor winners.
    await expect(makeTable({ ...actor, role: "seller" }, ballot, "readers")).rejects.toThrow("role");
    await finishCount(actor, ballot);
    expect((await makeTable(actor, await now(id), "winners")).rows.length).toBeGreaterThan(0);
  });
});

describe("practice and second looks", () => {
  it("AC35 fills a private copy with 1,200 invented voters and says what was missed", async () => {
    const { id, publication } = await openBallot(actor);
    const start = Date.now();
    const copy = await startPractice(actor, await now(id), publication, 11);
    expect(Date.now() - start).toBeLessThan(30_000);
    const ballot = await now(copy);
    expect(ballot).toMatchObject({ practiceOf: id });
    expect((await progress(actor.workspaceId, copy)).voters).toBeDefined();
    const truth = await practiceTruth(actor.workspaceId, copy);
    expect(truth.reduce((n, t) => n + t.all, 0)).toBe(1_200);
    expect(truth.some((t) => t.cheat && t.counted > 0)).toBe(true);
    const { usedVoters } = await import("@/server/services/usage");
    expect(await usedVoters(actor.workspaceId)).toBe(0);
    const { loadPublic, loadPreview, forget } = await import("@/server/services/public");
    forget();
    expect(await loadPublic(publication.slug, ballot.slug)).toBeNull();
    expect(await loadPreview(actor.workspaceId, publication.slug, ballot.slug)).not.toBeNull();
    expect(await loadPreview((await person("Other")).workspaceId, publication.slug, ballot.slug)).toBeNull();
    const rises = await listLooks(actor, copy, "rise");
    expect(rises.length).toBeGreaterThan(0);
    for (const r of rises) await askSecondLook(actor, ballot, r.id);
    const asked = await listLooks(actor, copy, "rise");
    expect(asked.every((r) => r.look!.asked > 0)).toBe(true);
    for (const r of asked) await settleLook(actor, ballot, r.id, "left");
    await finishCount(actor, await now(copy));
  });

  it("AC33 and AC34 a second look writes to both sides equally, once each, and moves nothing by itself", async () => {
    const { id, page, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    const cat = tree[0]!.categories[0]!.id;
    const ids: Record<string, string> = {};
    for (let i = 0; i < 12; i++) await vote(page, `side${i}-${id.slice(0, 4)}@example.com`, { [cat]: i < 6 ? a!.id : b!.id });
    const ballot = await close(actor, id);
    const db = await database();
    for (const v of await db.select({ id: voters.id, n: picks.nomineeId }).from(voters).innerJoin(picks, eq(picks.voterId, voters.id)).where(eq(voters.ballotId, id))) ids[v.id] = v.n;
    const side = Object.keys(ids).filter((k) => ids[k] === a!.id);

    const [rise] = await db.insert(rises).values({ workspaceId: actor.workspaceId, ballotId: id, categoryId: cat, nomineeId: a!.id, place: 1, fromAt: new Date(), toAt: new Date(), votes: 6, usual: 1, voterIds: side }).returning();
    const sent = await askSecondLook(actor, ballot, rise!.id);
    expect(sent).toEqual({ asked: 6, others: 6 });
    await expect(askSecondLook(actor, ballot, rise!.id)).rejects.toThrow();
    const { mailSettled } = await import("@/server/email/send");
    await mailSettled();
    const [m] = await mailTo(`side0-${id.slice(0, 4)}@example.com`, "look");
    expect(m!.body).not.toContain(a!.name);
    const link = new URL(/https?:\S+look\?\S+/.exec(m!.body)![0]);
    const before = await progress(actor.workspaceId, id);
    const looked = await readLookLink(link.searchParams.get("v")!, link.searchParams.get("s")!);
    expect(looked).not.toBeNull();
    expect(await readLookLink(link.searchParams.get("v")!, "forged")).toBeNull();
    await answerLook(link.searchParams.get("v")!, link.searchParams.get("s")!, true);
    expect(await progress(actor.workspaceId, id)).toEqual(before);
    // Real readers need time to answer, and seven answers prove nothing.
    await expect(settleLook(actor, ballot, rise!.id, "aside")).rejects.toThrow("Wait two days");
    await db.update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.id, rise!.id));
    await expect(settleLook(actor, ballot, rise!.id, "aside")).rejects.toThrow("Too few people answered");
    expect((await progress(actor.workspaceId, id)).voters).toMatchObject({ counted: 12, aside: 0 });
  });

  it("AC34 sets aside a rise only when its voters confirmed clearly less often than the others, and prints both numbers", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    const inside = await crowd(id, a!.id, 40);
    const others = await crowd(id, b!.id, 40);
    const ballot = await close(actor, id);
    const db = await database();
    await db.update(voters).set({ lookAskedAt: new Date() }).where(inArray(voters.id, [...inside, ...others]));
    await db.update(voters).set({ lookAnswer: true, lookAnsweredAt: new Date(Date.now() - 2 * DAY) }).where(inArray(voters.id, [...inside.slice(0, 15), ...others.slice(0, 16)]));
    const [rise] = await db.insert(rises).values({ workspaceId: actor.workspaceId, ballotId: id, categoryId: tree[0]!.categories[0]!.id, nomineeId: a!.id, place: 1, fromAt: new Date(), toAt: new Date(), votes: 40, usual: 4, voterIds: inside, others, askedAt: new Date(Date.now() - 3 * DAY) }).returning();
    await expect(settleLook(actor, ballot, rise!.id, "aside")).rejects.toThrow("about as often as the others");
    await db.update(voters).set({ lookAnswer: null }).where(inArray(voters.id, inside.slice(2, 15)));
    expect(await settleLook(actor, ballot, rise!.id, "aside")).toBe(38);
    const result = await finishCount(actor, await now(id));
    expect(result.voters).toMatchObject({ counted: 42, aside: 38 });
    expect(result.rises.looks).toEqual([{ asked: 40, yes: 2, othersAsked: 40, othersYes: 16, aside: true }]);
    expect(result.firsts).toMatchObject({ places: 1, asked: 0 });
  });

  it("AC69 asks voters of every first place, and others by the same lot, once, and says nothing about who is ahead", async () => {
    const { id, tree } = await openBallot(actor);
    const cat = tree[0]!.categories[0]!;
    const [a, b] = cat.nominees;
    const bought = await crowd(id, a!.id, 40, "counted", true);
    const real = await crowd(id, b!.id, 30, "counted", true);
    await expect(askFirstPlaces(actor, await now(id))).rejects.toThrow("after voting has closed");
    const ballot = await close(actor, id);
    expect(await askFirstPlaces(actor, ballot)).toEqual({ places: 1, asked: 70 });
    await expect(askFirstPlaces(actor, ballot)).rejects.toThrow("already asked");
    const { mailSettled } = await import("@/server/email/send");
    await mailSettled();
    const db = await database();
    const mails = await db.select().from(emails).where(and(eq(emails.workspaceId, actor.workspaceId), eq(emails.template, "look")));
    expect(mails).toHaveLength(70);

    const [first] = await listLooks(actor, id, "first");
    expect(first).toMatchObject({ category: cat.name, votes: 40, rest: 0, look: { asked: 40, othersAsked: 30, says: "too_early", waiting: true } });
    expect(JSON.stringify(first)).not.toContain(a!.name);
    expect(JSON.stringify(first)).not.toContain(a!.id);
    await db.update(voters).set({ lookAnswer: true, lookAnsweredAt: new Date(Date.now() - 2 * DAY) }).where(inArray(voters.id, [...bought.slice(0, 2), ...real.slice(0, 13)]));
    await expect(settleLook(actor, ballot, first!.id, "aside")).rejects.toThrow("Wait two days");
    await db.update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.id, first!.id));
    await db.update(voters).set({ lookAskedAt: new Date(Date.now() - 3 * DAY) }).where(inArray(voters.id, [...bought, ...real]));
    expect(await settleLook(actor, ballot, first!.id, "aside")).toBe(38);

    // The name that comes first now is asked about too, by itself. Its voters already answered, so nobody gets a second mail.
    const after = await listLooks(actor, id, "first");
    expect(after.map((x) => [x.outcome, x.look!.asked])).toEqual([["aside", 40], [null, 30]]);
    await mailSettled();
    expect(await db.select().from(emails).where(and(eq(emails.workspaceId, actor.workspaceId), eq(emails.template, "look")))).toHaveLength(70);
    const result = await finishCount(actor, await now(id));
    expect(result.categories.find((c) => c.id === cat.id)!.winners[0]).toMatchObject({ name: b!.name, votes: 30 });
    expect(result.firsts).toEqual({ places: 1, asked: 1, same: 0, fewer: 0, unclear: 1, early: 0, aside: 1, voters: { asked: 30, yes: 13, othersAsked: 2, othersYes: 2 } });
    const texts = (await withWorkspace(actor.workspaceId, (tx) => readRecord(tx, id))).map((l) => l.action);
    expect(texts.filter((x) => x.startsWith("first"))).toEqual(["firsts_looked", "first_aside", "firsts_looked"]);
  });

  it("AC69 asks a sample first, and everybody else of that name before anything is set aside", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    await crowd(id, a!.id, 190, "counted", true);
    await crowd(id, b!.id, 160, "counted", true);
    const ballot = await close(actor, id);
    expect(await askFirstPlaces(actor, ballot)).toEqual({ places: 1, asked: expect.any(Number) });
    const db = await database();
    const [row] = await db.select().from(rises).where(eq(rises.ballotId, id));
    expect([row!.voterIds.length, row!.votes]).toEqual([150, 190]);
    // The others are drawn by the same lot, so the share that got a mail is the same for every name.
    expect(Math.abs(row!.others!.length / 160 - 150 / 190)).toBeLessThan(0.25);
    await db.update(voters).set({ lookAnswer: true, lookAnsweredAt: new Date(Date.now() - 2 * DAY) }).where(inArray(voters.id, [...row!.voterIds.slice(0, 8), ...row!.others!.slice(0, 60)]));
    await expect(askRest(actor, ballot, row!.id)).rejects.toThrow("Wait two days");
    const past = () => db.update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.id, row!.id));
    await past();
    await expect(settleLook(actor, ballot, row!.id, "aside")).rejects.toThrow("Ask the rest");
    expect(await askRest(actor, ballot, row!.id)).toBe(40);
    await expect(askRest(actor, ballot, row!.id)).rejects.toThrow("already asked");
    await expect(settleLook(actor, ballot, row!.id, "aside")).rejects.toThrow("Wait two days");
    await past();
    expect(await settleLook(actor, ballot, row!.id, "aside")).toBe(182);
  });

  it("AC69 leaves an honest first place alone", async () => {
    const { id, tree } = await openBallot(actor);
    const [a, b] = tree[0]!.categories[0]!.nominees;
    const own = await crowd(id, a!.id, 40, "counted", true);
    const others = await crowd(id, b!.id, 30, "counted", true);
    const ballot = await close(actor, id);
    await askFirstPlaces(actor, ballot);
    const db = await database();
    await db.update(voters).set({ lookAnswer: true, lookAnsweredAt: new Date(Date.now() - 2 * DAY) }).where(inArray(voters.id, [...own.slice(0, 14), ...others.slice(0, 12)]));
    await db.update(rises).set({ askedAt: new Date(Date.now() - 3 * DAY) }).where(eq(rises.ballotId, id));
    const [first] = await listLooks(actor, id, "first");
    await expect(settleLook(actor, ballot, first!.id, "aside")).rejects.toThrow("about as often as the others");
    const result = await finishCount(actor, await now(id));
    expect(result.firsts).toEqual({ places: 1, asked: 1, same: 1, fewer: 0, unclear: 0, early: 0, aside: 0, voters: { asked: 40, yes: 14, othersAsked: 30, othersYes: 12 } });
  });
});
