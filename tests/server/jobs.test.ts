import { and, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/server/db/client";
import { ballots, tickets, voters } from "@/server/db/schema";
import { mailSettled } from "@/server/email/send";
import { getBallot, publishWinners } from "@/server/services/ballots";
import { finishCount } from "@/server/services/count";
import { purge, runJobs } from "@/server/services/jobs";
import { stopTips } from "@/server/services/support";
import type { Actor } from "@/server/services/workspaces";
import { clearCookies, close, DAY, HOUR, mailTo, openBallot, paidPlan, person, setBallot, setWorkspace, vote } from "./helpers";

let actor: Actor;
let owner: string;
let userId: string;
beforeEach(async () => {
  clearCookies();
  await (await database()).execute(sql`update workspaces set suspended_at = now()`);
  const p = await person();
  await paidPlan(p.workspaceId, "town");
  [actor, owner, userId] = [p.actor, p.email, p.userId];
});
const run = async (at = new Date()) => { const r = await runJobs(at); await mailSettled(); return r; };
const count = async (template: string) => (await mailTo(owner, template)).length;
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;

describe("AC65 every mail at its moment, once", () => {
  it("names to tidy, voting that waits, three days left, and closed", async () => {
    const { id } = await openBallot(actor, { rules: { nominations: true } });
    await run();
    expect(await count("tidyNow")).toBe(0);
    await setBallot(id, { nominateUntil: new Date(Date.now() - HOUR), voteFrom: new Date(Date.now() + HOUR) });
    await run();
    await run();
    expect([await count("tidyNow"), await count("tidyLate")]).toEqual([1, 0]);
    await setBallot(id, { voteFrom: new Date(Date.now() - HOUR) });
    await run();
    await run();
    expect(await count("tidyLate")).toBe(1);
    await setBallot(id, { namesReadyAt: new Date(), voteFrom: new Date(Date.now() - 10 * DAY), voteUntil: new Date(Date.now() + 4 * DAY) });
    await run();
    expect(await count("closingSoon")).toBe(0);
    await setBallot(id, { voteUntil: new Date(Date.now() + 2 * DAY) });
    await run();
    await run();
    expect(await count("closingSoon")).toBe(1);
    await setBallot(id, { voteUntil: new Date(Date.now() - 1000) });
    const done = await run();
    expect(done.errors).toBe(0);
    await run();
    expect(await count("closed")).toBe(1);
    expect((await now(id)).closedAt).not.toBeNull();
  });

  it("a hand with the start, a practice run, next year, and none of it with tips off", async () => {
    const age = (days: number) => new Date(Date.now() + days * DAY);
    await run(age(1));
    expect(await count("noBallot")).toBe(0);
    await run(age(3));
    await run(age(4));
    expect(await count("noBallot")).toBe(1);
    const { id, publication } = await openBallot(actor);
    await setBallot(id, { createdAt: age(-3) });
    await run();
    await run();
    expect(await count("tryPractice")).toBe(1);
    const link = new URL(/https?:\S+unsubscribe\?\S+/.exec((await mailTo(owner, "tryPractice"))[0]!.body)![0]);
    await finishCount(actor, await close(actor, id));
    await publishWinners(actor, await now(id), publication);
    await run(age(200));
    expect(await count("nextYear")).toBe(0);
    // AC57: the link at the foot of a tip switches all of them off.
    expect(await stopTips(link.searchParams.get("u")!, "forged")).toBe(false);
    expect(await stopTips(userId, link.searchParams.get("s")!)).toBe(true);
    await setBallot(id, { purgedAt: new Date() });
    await run(age(310));
    expect(await count("nextYear")).toBe(0);
    await (await database()).execute(sql`update users set tips_opt_out = false where id = ${userId}`);
    await run(age(310));
    await run(age(311));
    expect(await count("nextYear")).toBe(1);
  });

  it("a yearly plan that renews, but not one that was cancelled", async () => {
    await setWorkspace(actor.workspaceId, { periodEndsAt: new Date(Date.now() + 13 * DAY), cancelsAt: new Date(Date.now() + 13 * DAY) });
    await run();
    expect(await count("renews")).toBe(0);
    await setWorkspace(actor.workspaceId, { cancelsAt: null });
    await run();
    await run();
    expect(await count("renews")).toBe(1);
    expect((await mailTo(owner, "renews"))[0]!.body).toContain("$468");
  });

  it("80% and 100% of the voters, once each, without those set aside", async () => {
    await setWorkspace(actor.workspaceId, { plan: "free", billingStatus: "none" });
    const { id, page, tree } = await openBallot(actor);
    const add = (n: number, status: string) => database().then((db) => db.execute(sql`insert into voters (workspace_id, ballot_id, phase, email_code, receipt, status) select ${actor.workspaceId}, ${id}, 'vote', gen_random_uuid(), gen_random_uuid(), ${status} from generate_series(1, ${n}::int)`));
    const pick = { [tree[0]!.categories[0]!.id]: tree[0]!.categories[0]!.nominees[0]!.id };
    const later = async () => { await setBallot(id, { judgedAt: null }); await run(); };
    await add(2_000, "aside");
    await vote(page, "a@example.com", pick);
    await later();
    expect(await count("limit")).toBe(0);
    await add(205, "counted");
    await later();
    await later();
    expect(await count("limit")).toBe(1);
    await add(60, "counted");
    await later();
    await later();
    expect(await count("limit")).toBe(2);
  });

  it("AC58 a voter gets the code and nothing else from all of this", async () => {
    const { page, tree, id } = await openBallot(actor);
    await vote(page, "quiet@example.com", { [tree[0]!.categories[0]!.id]: tree[0]!.categories[0]!.nominees[0]!.id }, { optIn: true });
    await close(actor, id);
    await run(new Date());
    expect((await mailTo("quiet@example.com")).map((m) => m.template)).toEqual(["code"]);
    // Two days later not even the code mail is left, and nothing new came.
    for (const d of [3, 30, 310]) await run(new Date(Date.now() + d * DAY));
    expect(await mailTo("quiet@example.com")).toEqual([]);
  });
});

describe("deleting on time", () => {
  it("forgets unconfirmed votes the next day, and voters half a year after the winners", async () => {
    const { page, tree, id, publication } = await openBallot(actor);
    const pick = { [tree[0]!.categories[0]!.id]: tree[0]!.categories[0]!.nominees[0]!.id };
    await vote(page, "keep@example.com", pick, { optIn: true });
    await vote(page, "gone@example.com", pick);
    await finishCount(actor, await close(actor, id));
    await publishWinners(actor, await now(id), publication);
    const db = await database();
    await purge(new Date(Date.now() + 2 * DAY));
    expect((await db.select().from(tickets).where(eq(tickets.ballotId, id))).every((t) => t.payload === null)).toBe(true);
    expect((await db.select().from(voters).where(and(eq(voters.ballotId, id)))).every((v) => v.email && v.trace)).toBe(true);
    await purge(new Date(Date.now() + 181 * DAY));
    const rows = await db.select().from(voters).where(eq(voters.ballotId, id));
    expect(rows).toHaveLength(2);
    expect(rows.every((v) => v.trace === null && v.emailCode === null)).toBe(true);
    // Whoever asked for the newsletter stays on that list.
    expect(rows.filter((v) => v.email)).toHaveLength(1);
    expect(await db.select().from(tickets).where(eq(tickets.ballotId, id))).toHaveLength(0);
    expect((await db.select().from(ballots).where(eq(ballots.id, id)))[0]!.purgedAt).not.toBeNull();
  });
});
