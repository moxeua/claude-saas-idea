import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { actorFor, clearCookies, close, codeFor, FOOD, mailTo, openBallot, paidPlan, person, request, rowsOf, seen, setBallot, visit, vote } from "./helpers";
import { database } from "@/server/db/client";
import { picks, tickets, voters } from "@/server/db/schema";
import { finishCount, progress } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { checkReceipt, confirmCode, confirmLink, keepKey, knownVoter, requestCode, voteAgain } from "@/server/services/voting";
import type { Actor } from "@/server/services/workspaces";

let actor: Actor;
beforeEach(async () => {
  const p = await person();
  await paidPlan(p.workspaceId, "county");
  actor = p.actor;
});
const first = (t: Awaited<ReturnType<typeof seen>>["tree"], c = 0, n = 0) => ({ [t[0]!.categories[c]!.id]: t[0]!.categories[c]!.nominees[n]!.id });

describe("voting", () => {
  it("AC2 counts nothing before the code is typed", async () => {
    const { page, tree, id } = await openBallot(actor);
    const sent = await requestCode(page, "reader1@example.com", { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false });
    expect((await progress(actor.workspaceId, id)).votes).toBe(0);
    expect(sent.to).toBe("re…@example.com");
    const receipt = await confirmCode(page, sent.ticket, await codeFor("reader1@example.com"));
    expect(receipt.receipt).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(receipt.mark).toHaveLength(12);
    expect((await progress(actor.workspaceId, id)).votes).toBe(1);
  });

  it("AC3 gives one mailbox one pick per category, however it is written", async () => {
    const { page, tree, id } = await openBallot(actor);
    await vote(page, "mia.lopez@gmail.com", first(tree, 0, 0));
    await vote(page, "Mialopez+x@googlemail.com", { ...first(tree, 0, 1), ...first(tree, 1, 0) });
    const p = await progress(actor.workspaceId, id);
    expect(p.voters.counted).toBe(1);
    expect(p.votes).toBe(2);
    // The later choice stands.
    const rows = await (await database()).select().from(picks).where(eq(picks.ballotId, id));
    expect(rows.map((r) => r.nomineeId).sort()).toEqual([tree[0]!.categories[0]!.nominees[1]!.id, tree[0]!.categories[1]!.nominees[0]!.id].sort());
    // Dots matter everywhere except at Gmail.
    await vote(page, "a.b@example.com", first(tree));
    await vote(page, "ab@example.com", first(tree));
    expect((await progress(actor.workspaceId, id)).voters.counted).toBe(3);
  });

  it("AC3 remembers a browser, but not a shared one", async () => {
    const { page, tree } = await openBallot(actor);
    clearCookies();
    const shared = await vote(page, "shared@example.com", first(tree), { shared: true });
    expect(shared.key).toBeNull();
    const own = await vote(page, "own@example.com", first(tree));
    await keepKey(page.ballot.id, "vote", own.key, false);
    expect(await knownVoter(page, "vote")).toMatchObject({ who: "o…@example.com", votedToday: true, picks: first(tree) });
    await voteAgain(page, own.key!, { picks: first(tree, 1), names: {}, visit: visit() });
    expect(Object.keys((await knownVoter(page, "vote"))!.picks)).toHaveLength(2);
    await expect(voteAgain(page, "not-a-key", { picks: first(tree), names: {}, visit: visit() })).rejects.toThrow("do not remember");
  });

  it("AC4 and AC19 count a three-day daily ballot, and both lines add up", async () => {
    const { page, tree, id } = await openBallot(actor, { rules: { frequency: "daily" } });
    const a = await vote(page, "daily1@example.com", { ...first(tree), ...first(tree, 1) });
    // The same day again changes the pick, it does not add one.
    await voteAgain(page, a.key!, { picks: first(tree, 0, 1), names: {}, visit: visit() });
    expect((await progress(actor.workspaceId, id)).votes).toBe(2);
    const db = await database();
    for (let i = 0; i < 2; i++) {
      await db.execute(sql`update picks set day = day - 1 where ballot_id = ${id}`);
      await voteAgain(page, a.key!, { picks: first(tree, 0, 1), names: {}, visit: visit() });
    }
    await vote(page, "daily2@example.com", first(tree, 0, 1));
    await vote(page, "daily3@example.com", first(tree, 2, 1));
    const [third] = await db.select().from(voters).where(eq(voters.ballotId, id)).orderBy(sql`created_at desc`).limit(1);
    const ballot = await close(actor, id);
    await db.update(voters).set({ status: "aside", reasons: [{ reason: "same_device", points: 60 }] }).where(eq(voters.id, third!.id));
    const result = await finishCount(actor, ballot);
    expect(result.voters).toEqual({ counted: 2, held: 0, aside: 1 });
    // Day 1: two categories. Days 2 and 3: one each. Then one more reader, and one set aside.
    expect(result.votes).toEqual({ counted: 5, held: 0, aside: 1, removed: 0 });
    const page2 = await readCount((await seen(actor, id)).page.ballot);
    expect(page2.total.voters).toBe(result.voters.counted + result.voters.held + result.voters.aside);
    expect(page2.total.votes).toBe(result.votes.counted + result.votes.held + result.votes.aside + result.votes.removed);
    const [n] = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from picks where ballot_id = ${id}`));
    expect(n!.n).toBe(page2.total.votes);
  });

  it("AC5 asks for the number of categories in the rules", async () => {
    const { page, tree } = await openBallot(actor, { rules: { minCategories: 3 } });
    await expect(vote(page, "few@example.com", first(tree))).rejects.toThrow("Vote in at least 3 categories. 2 more to go.");
    await vote(page, "enough@example.com", { ...first(tree), ...first(tree, 1), ...first(tree, 2) });
  });

  it("AC8 takes nothing after closing time, even with an old page", async () => {
    const { page, tree, id } = await openBallot(actor);
    const sent = await requestCode(page, "late@example.com", { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false });
    const code = await codeFor("late@example.com");
    await setBallot(id, { voteUntil: new Date(Date.now() - 1000) });
    const old = (await seen(actor, id)).page;
    await expect(confirmCode(old, sent.ticket, code)).rejects.toThrow("Voting has closed");
    await expect(requestCode(old, "later@example.com", { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false })).rejects.toThrow("Voting has closed");
  });

  it("AC9 limits wrong codes, old codes and the number of codes", async () => {
    const { page, tree } = await openBallot(actor);
    const ask = (email: string) => requestCode(page, email, { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false });
    const sent = await ask("guess@example.com");
    const right = await codeFor("guess@example.com");
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await expect(confirmCode(page, sent.ticket, wrong)).rejects.toThrow("not right");
    await expect(confirmCode(page, sent.ticket, right)).rejects.toThrow("Too many wrong codes");
    const old = await ask("old@example.com");
    await (await database()).update(tickets).set({ sentAt: new Date(Date.now() - 31 * 60_000) }).where(eq(tickets.id, old.ticket));
    await expect(confirmCode(page, old.ticket, await codeFor("old@example.com"))).rejects.toThrow("too old");
    for (let i = 0; i < 5; i++) await ask("many@example.com");
    await expect(ask("many@example.com")).rejects.toThrow("five codes today");
    // Another way of writing the same mailbox does not help.
    await expect(ask("many+2@example.com")).rejects.toThrow("five codes today");
    const db = await database();
    await db.execute(sql`update tickets set sent_at = sent_at - interval '2 days' where ballot_id = ${page.ballot.id}`);
    for (let i = 0; i < 5; i++) await ask("many@example.com");
    await db.execute(sql`update tickets set sent_at = sent_at - interval '2 days' where ballot_id = ${page.ballot.id}`);
    await expect(ask("many@example.com")).rejects.toThrow("all its codes");
    // Where a vote a day is allowed, a browser that forgets needs a code a day.
    const daily = await openBallot(actor, { rules: { frequency: "daily" } });
    for (let day = 0; day < 13; day++) {
      await requestCode(daily.page, "daily@example.com", { picks: first(daily.tree), names: {}, visit: visit() }, { optIn: false, shared: false });
      await db.execute(sql`update tickets set sent_at = sent_at - interval '1 day' where ballot_id = ${daily.id}`);
    }
  });

  it("AC10 refuses throwaway addresses at the door", async () => {
    const { page, tree } = await openBallot(actor);
    await expect(vote(page, "x@mailinator.com", first(tree))).rejects.toThrow("Throwaway addresses");
    await expect(vote(page, "x@eu.mailinator.com", first(tree))).rejects.toThrow("Throwaway addresses");
    await expect(vote(page, "not an address", first(tree))).rejects.toThrow("full email address");
  });

  it("AC11 stores the newsletter yes only when ticked, with its words", async () => {
    const { page, tree, id } = await openBallot(actor);
    await vote(page, "no@example.com", first(tree));
    await vote(page, "yes@example.com", first(tree), { optIn: true });
    const rows = await (await database()).select({ at: voters.optInAt, text: voters.optInText }).from(voters).where(eq(voters.ballotId, id));
    expect(rows.filter((r) => r.at)).toHaveLength(1);
    expect(rows.find((r) => r.at)!.text).toContain(page.publication.name);
  });

  it("the link in the mail does the same as the code, once", async () => {
    const { page, tree, id } = await openBallot(actor);
    await requestCode(page, "link@example.com", { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false });
    await codeFor("link@example.com");
    const [m] = await mailTo("link@example.com", "code");
    const token = /confirm\?t=([\w-]+)/.exec(m!.body)![1]!;
    expect((await confirmLink(page, token)).categories).toBe(1);
    await expect(confirmLink(page, token)).rejects.toThrow("already used");
    expect((await progress(actor.workspaceId, id)).votes).toBe(1);
    expect(m!.sender).toBe(page.publication.name);
    expect(m!.urgent).toBe(true);
  });

  it("ignores names of another ballot and unknown categories", async () => {
    const a = await openBallot(actor);
    const b = await openBallot(actor);
    await expect(vote(a.page, "mix@example.com", first(b.tree))).rejects.toThrow("Choose somebody first");
    await expect(vote(a.page, "mix@example.com", { [a.tree[0]!.categories[0]!.id]: a.tree[0]!.categories[1]!.nominees[0]!.id })).rejects.toThrow("Choose somebody first");
  });

  it("AC22 answers a receipt without saying what was chosen", async () => {
    const { page, tree, id } = await openBallot(actor);
    const r = await vote(page, "receipt@example.com", first(tree));
    expect(await checkReceipt(page, r.receipt.toLowerCase().replaceAll("-", " "))).toBe("received");
    expect(await checkReceipt(page, "AAAA-BBBB-CCCC")).toBe("unknown");
    await finishCount(actor, await close(actor, id));
    expect(await checkReceipt((await seen(actor, id)).page, r.receipt)).toBe("counted");
  });

  it("AC51 the free plan stops at 1,000 voters and says so, a paid one never does", async () => {
    const free = await person("Free");
    const own = await actorFor(free.workspaceId, free.userId);
    const { page, tree, id } = await openBallot(own, { tree: FOOD });
    await (await database()).execute(sql`insert into voters (workspace_id, ballot_id, phase, email_code, receipt, status) select ${own.workspaceId}, ${id}, 'vote', 'x' || g, 'R' || ${id} || g, case when g <= 1000 then 'counted' else 'aside' end from generate_series(1, 6000) g`);
    await expect(vote(page, "full@example.com", first(tree))).rejects.toThrow("This vote is full");
    await paidPlan(own.workspaceId, "town");
    await vote(page, "full@example.com", first(tree));
  });

  it("a crowded connection gets a kind answer after 300 codes an hour", async () => {
    const { page, tree } = await openBallot(actor);
    request.ip = "198.51.100.77";
    const db = await database();
    await requestCode(page, "crowd@example.com", { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false });
    await db.execute(sql`update rate_limits set count = 300 where window_start > now() - interval '61 minutes' and count = 1`);
    await expect(requestCode(page, "crowd2@example.com", { picks: first(tree), names: {}, visit: visit() }, { optIn: false, shared: false })).rejects.toThrow("Many people are voting from this connection");
    request.ip = "203.0.113.7";
  });
});
