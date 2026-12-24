import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as badge } from "@/app/api/badge/[publication]/[ballot]/[nominee]/route";
import { phaseOf } from "@/lib/ballot";
import { database, withWorkspace } from "@/server/db/client";
import { ballots, emails, nominees, picks, publications, users, voters } from "@/server/db/schema";
import { mailSettled } from "@/server/email/send";
import { funnel, FUNNEL, grantPlan, listWorkspacesForAdmin, publicBallotsForAdmin, removeEntryAsOwner, reportsForAdmin, setSuspended, systemState, takeDown } from "@/server/services/admin";
import { getBallot, publishWinners } from "@/server/services/ballots";
import { decide, finishCount, listVoters, savePaper } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { exportAccount, makeTable } from "@/server/services/exports";
import { runJobs } from "@/server/services/jobs";
import { addName, mergeNames, moveName, removeName, renameName, reportName, restoreName } from "@/server/services/names";
import { forget, loadPublic } from "@/server/services/public";
import { stopTips } from "@/server/services/support";
import { planOf, usedVoters } from "@/server/services/usage";
import type { Actor } from "@/server/services/workspaces";
import { actorFor, clearCookies, close, crowd, DAY, mailTo, openBallot, paidPlan, person, request, seen, setWorkspace, vote } from "./helpers";
import { reported } from "./request";

let actor: Actor;
let owner: Awaited<ReturnType<typeof person>>;
beforeEach(async () => {
  clearCookies();
  owner = await person();
  await paidPlan(owner.workspaceId, "town");
  actor = owner.actor;
});
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;
let n = 0;
/** `votes` readers for one name of a category, each from a home of their own. */
async function readers(made: Awaited<ReturnType<typeof openBallot>>, category: string, nominee: string, votes: number) {
  for (let i = 0; i < votes; i++) { clearCookies(); request.ip = `198.51.${(++n >> 8) % 250}.${n % 250}`; await vote(made.page, `reader${n}@example.com`, { [category]: nominee }); }
}

describe("the badge", () => {
  it("AC16 belongs to winners only, and says year and place", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    const [first, second, third] = c!.nominees;
    await readers(made, c!.id, first!.id, 3);
    await readers(made, c!.id, second!.id, 2);
    const get = async (nominee: string) => badge(new Request("http://localhost"), { params: Promise.resolve({ publication: made.publication.slug, ballot: made.page.ballot.slug, nominee }) });
    expect((await get(first!.id)).status).toBe(404);
    await finishCount(actor, await close(actor, made.id));
    // Counted, but not public yet: a badge would give the winner away.
    expect((await get(first!.id)).status).toBe(404);
    await publishWinners(actor, await now(made.id), made.publication);
    forget();
    const won = await get(first!.id);
    expect(won.status).toBe(200);
    const svg = await won.text();
    expect(svg).toContain("First place");
    expect(svg).toContain("2027");
    expect(svg).toContain(c!.name);
    expect(await (await get(second!.id)).text()).toContain("Second place");
    expect((await get(third!.id)).status).toBe(404);
    expect((await get("nobody")).status).toBe(404);
  });
});

describe("what readers can check", () => {
  it("AC20 every staff change is on the record with its reason, and nobody's name", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    await readers(made, c!.id, c!.nominees[0]!.id, 2);
    const { rows } = await listVoters(actor, made.id, { show: "all", page: 0 });
    await expect(decide(actor, await now(made.id), [rows[0]!.id], "aside", "pattern")).rejects.toThrow("too few voters");
    await crowd(made.id, c!.nominees[0]!.id, 6);
    await decide(actor, await now(made.id), [rows[0]!.id], "aside", "pattern");
    await renameName(actor, await now(made.id), c!.nominees[0]!.id, c!.nominees[0]!.name.replace("'", "’"));
    await removeName(actor, await now(made.id), c!.nominees[2]!.id, "closed");
    const lines = (await readCount(await now(made.id))).lines;
    expect(lines.map((l) => l.action)).toEqual(expect.arrayContaining(["published", "opened", "set_aside", "respelled", "removed"]));
    expect(lines.find((l) => l.action === "set_aside")!.detail).toMatchObject({ voters: 1, reason: "pattern" });
    const all = JSON.stringify(lines);
    expect(all).not.toContain("Dana");
    expect(all).not.toContain("@");
    expect(all).not.toContain(c!.nominees[2]!.name);
    expect(new Set(lines.map((l) => l.who))).toEqual(new Set(["The publisher", "The calendar"]));
  });

  it("AC60 a money line that is off is said to be off, and never shows its number", async () => {
    const made = await openBallot(actor, { rules: { showBought: false, showAdvertisers: false } });
    const [c] = made.tree[0]!.categories;
    await readers(made, c!.id, c!.nominees[0]!.id, 2);
    await finishCount(actor, await close(actor, made.id));
    await publishWinners(actor, await now(made.id), made.publication);
    const page = await readCount(await now(made.id));
    expect(page.result!.money).toMatchObject({ bought: -1, advertisers: -1 });
    expect(page.lines.find((l) => l.action === "opened")!.detail).toMatchObject({ bought_shown: false });
  });

  it("AC67 after the count is finished nothing about it can be changed", async () => {
    const made = await openBallot(actor, { rules: { paper: "counted" } });
    const [c] = made.tree[0]!.categories;
    await readers(made, c!.id, c!.nominees[0]!.id, 2);
    await savePaper(actor, await close(actor, made.id), { [c!.nominees[0]!.id]: 4 });
    await finishCount(actor, await now(made.id));
    const done = await now(made.id);
    const before = JSON.stringify(done.result);
    const { rows } = await listVoters(actor, made.id, { show: "all", page: 0 });
    const [a, b] = c!.nominees;
    for (const change of [
      () => decide(actor, done, [rows[0]!.id], "aside", "pattern"), () => savePaper(actor, done, { [a!.id]: 9 }), () => removeName(actor, done, a!.id, "closed"), () => mergeNames(actor, done, a!.id, [b!.id]),
      () => moveName(actor, done, a!.id, made.tree[0]!.categories[1]!.id), () => restoreName(actor, done, a!.id), () => addName(actor, done, c!.id, "Late Pizza"), () => finishCount(actor, done),
    ]) await expect(change(), String(change)).rejects.toThrow(/count is finished|voting has closed|voting has opened|no longer|already/i);
    expect(JSON.stringify((await now(made.id)).result)).toBe(before);
  });
});

describe("spelling after voting has opened", () => {
  it("can be put right, and cannot hand the votes to somebody else", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    const [a, b] = c!.nominees;
    await renameName(actor, await now(made.id), a!.id, "Aldo’s Pizza");
    await expect(renameName(actor, await now(made.id), a!.id, "Vince’s Tacos")).rejects.toThrow("different name");
    await expect(renameName(actor, await now(made.id), a!.id, b!.name)).rejects.toThrow("the same");
    await readers(made, c!.id, a!.id, 2);
    await renameName(actor, await now(made.id), a!.id, "Aldo’s Pizzas");
    await finishCount(actor, await close(actor, made.id));
    await expect(renameName(actor, await now(made.id), a!.id, "Aldo’s Pizza")).rejects.toThrow("spellings stay");
    expect((await now(made.id)).result!.categories.find((x) => x.id === c!.id)!.winners[0]!.name).toBe("Aldo’s Pizzas");
    expect((await readCount(await now(made.id))).broken).toBeNull();
  });
});

describe("downloads", () => {
  it("the votes add up to the result, and what did not count is never listed by name", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    const [a, b] = c!.nominees;
    await crowd(made.id, a!.id, 30);
    await crowd(made.id, b!.id, 12);
    await expect(makeTable(actor, await now(made.id), "votes")).rejects.toThrow("sealed");
    const few = await crowd(made.id, a!.id, 3);
    const many = await crowd(made.id, b!.id, 11);
    await decide(actor, await now(made.id), few, "aside", "pattern");
    await decide(actor, await now(made.id), many, "aside", "not_reader");
    await finishCount(actor, await close(actor, made.id));
    const { headers, rows } = await makeTable(actor, await now(made.id), "votes");
    expect(headers).toEqual(["Category", "Name", "Result", "Reason", "Votes"]);
    expect(rows.filter((r) => r[2] === "Counted").map((r) => [r[1], r[4]])).toEqual([[a!.name, 30], [b!.name, 12]]);
    // Staff choose whom to set aside. By name, a group with one stranger in it would show what the stranger chose.
    expect(rows.filter((r) => r[2] === "Set aside").map((r) => [r[0], r[1], r[4]]).sort()).toEqual([["All categories", "", 11], ["All categories", "", 3]]);
    expect(rows.filter((r) => r[2] === "Set aside").every((r) => String(r[3]).startsWith("Staff: "))).toBe(true);
    expect(rows.reduce((n, r) => n + Number(r[4]), 0)).toBe(56);
  });
  it("AC39 shops go out as a table, and AC52 the whole account as one file", async () => {
    const made = await openBallot(actor);
    expect((await makeTable({ ...actor, role: "seller" }, await now(made.id), "shops")).headers).toContain("Contact");
    await expect(makeTable({ ...actor, role: "seller" }, await now(made.id), "names")).rejects.toThrow("role");
    const all = await exportAccount(actor);
    expect(Object.keys(all).sort()).toEqual(["account", "ballots", "log", "people", "publications"]);
    expect((all.ballots as { title: string; record: unknown[] }[])[0]).toMatchObject({ title: "Best of Harborton" });
    expect(JSON.stringify(all)).not.toMatch(/passwordHash|scrypt|dataKey|emailCode/);
  });
});

describe("limits", () => {
  it("AC68 voters who are set aside use up nothing", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    await readers(made, c!.id, c!.nominees[0]!.id, 3);
    const before = await usedVoters(actor.workspaceId);
    await withWorkspace(actor.workspaceId, async (tx) => {
      await tx.execute(sql`insert into voters (id, ballot_id, workspace_id, phase, status, receipt, email_code) select gen_random_uuid(), ${made.id}, ${actor.workspaceId}, 'vote', 'aside', 'fake-' || g, 'fake-' || g from generate_series(1, 5000) g`);
    });
    expect(before).toBe(3);
    expect(await usedVoters(actor.workspaceId)).toBe(3);
  });
});

describe("AC57 tips", () => {
  it("each tip has a link that stops them, and the link cannot be guessed", async () => {
    await (await database()).execute(sql`update workspaces set suspended_at = now() where id <> ${owner.workspaceId}`);
    await setWorkspace(owner.workspaceId, { createdAt: new Date(Date.now() - 3 * DAY) });
    await runJobs(new Date());
    await mailSettled();
    const [mail] = await mailTo(owner.email, "noBallot");
    const link = new URL(/https?:\/\/\S+\/unsubscribe\?\S+/.exec(mail!.body)![0]);
    const [u, s] = [link.searchParams.get("u")!, link.searchParams.get("s")!];
    expect(await stopTips(u, `${s.slice(0, -1)}${s.endsWith("A") ? "B" : "A"}`)).toBe(false);
    expect(await stopTips((await person("Eve")).userId, s)).toBe(false);
    expect(await stopTips("x", s)).toBe(false);
    expect((await (await database()).select().from(users).where(eq(users.id, owner.userId)))[0]!.tipsOptOut).toBe(false);
    expect(await stopTips(u, s)).toBe(true);
    expect((await (await database()).select().from(users).where(eq(users.id, owner.userId)))[0]!.tipsOptOut).toBe(true);
  });
});

describe("AC54 the owner's desk", () => {
  it("counts each step, finds a publisher, gives a plan and ends it", async () => {
    await openBallot(actor);
    const steps = (await funnel(30)).steps;
    expect(steps.map((s) => s.key)).toEqual(FUNNEL.map((f) => f.key));
    expect(steps.find((s) => s.key === "ballot_published")!.n).toBeGreaterThan(0);
    for (let i = 1; i < 3; i++) expect(steps[i]!.n).toBeLessThanOrEqual(steps[0]!.n);
    const [row] = await listWorkspacesForAdmin(owner.email);
    expect(row).toMatchObject({ id: owner.workspaceId, owner: owner.email, ballots: 1, open: 1 });
    expect(await listWorkspacesForAdmin("100%_no")).toEqual([]);
    const other = await person("Free");
    await grantPlan(other.workspaceId, "city", 30);
    expect(await planOf(other.workspaceId)).toMatchObject({ reason: "granted", plan: { id: "city" } });
    await grantPlan(other.workspaceId, "none", 1);
    expect((await planOf(other.workspaceId)).plan.id).toBe("free");
    await (await database()).insert(emails).values({ recipient: "x@example.com", template: "code", subject: "x", html: "x", body: "x", status: "failed", error: "bounced" });
    expect((await systemState()).problems.some((p) => p.error === "bounced")).toBe(true);
  });
  it("shows when the scheduled work last ran and which step failed, while the others go on", async () => {
    const made = await openBallot(actor);
    await runJobs();
    expect((await systemState()).jobs).toMatchObject({ problems: [], done: { errors: 0 } });
    const db = await database();
    // A time zone that does not exist stops the mail about closing, and nothing else.
    await db.update(publications).set({ timezone: "Nowhere/Land" }).where(eq(publications.id, made.publication.id));
    await db.update(ballots).set({ voteFrom: new Date(Date.now() - 9 * DAY), voteUntil: new Date(Date.now() + 2 * DAY) }).where(eq(ballots.id, made.id));
    await runJobs();
    const { jobs } = await systemState();
    expect(jobs!.done.errors).toBe(1);
    expect(jobs!.problems).toEqual([expect.stringMatching(/^Mail: .*Nowhere/)]);
    expect(Date.now() - Date.parse(jobs!.at)).toBeLessThan(10_000);
    reported("Nowhere");
  });
  it("takes a page down with a line on the record, and closes a publisher's pages while suspended", async () => {
    const made = await openBallot(actor);
    const path = [made.publication.slug, made.page.ballot.slug] as const;
    expect((await publicBallotsForAdmin()).some((b) => b.id === made.id)).toBe(true);
    await takeDown(made.id, true);
    const { page } = await seen(actor, made.id);
    expect(page.ballot.removedAt).not.toBeNull();
    const [c] = made.tree[0]!.categories;
    await expect(vote(page, "late@example.com", { [c!.id]: c!.nominees[0]!.id })).rejects.toThrow();
    await takeDown(made.id, false);
    expect((await readCount(await now(made.id))).lines.filter((l) => l.who === "Fairest").map((l) => l.action)).toEqual(["taken_down", "put_back"]);
    await setSuspended(owner.workspaceId, true);
    forget();
    expect(await loadPublic(...path)).toBeNull();
    await setSuspended(owner.workspaceId, false);
    forget();
    expect(await loadPublic(...path)).not.toBeNull();
  });
  it("sees reports and can take a single entry off", async () => {
    const made = await openBallot(actor);
    const entry = made.tree[0]!.categories[0]!.nominees[0]!;
    await reportName(made.page, entry.id, { kind: "remove", message: "This is my home address", email: "sam@example.com" });
    expect((await reportsForAdmin()).some((r) => r.entry === entry.name)).toBe(true);
    await removeEntryAsOwner(made.id, entry.id, "asked");
    const [row] = await withWorkspace(actor.workspaceId, (tx) => tx.select().from(nominees).where(eq(nominees.id, entry.id)));
    expect(row!.status).toBe("removed");
    expect((await readCount(await now(made.id))).lines.at(-1)).toMatchObject({ who: "Fairest", action: "removed" });
  });
});

describe("the same second", () => {
  it("counts one voter when the code is sent twice at once", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    const { requestCode, confirmCode } = await import("@/server/services/voting");
    const { codeFor, visit } = await import("./helpers");
    const { ticket } = await requestCode(made.page, "twice@example.com", { picks: { [c!.id]: c!.nominees[0]!.id }, names: {}, visit: visit() }, { optIn: false, shared: false });
    const code = await codeFor("twice@example.com");
    const both = await Promise.allSettled([confirmCode(made.page, ticket, code), confirmCode(made.page, ticket, code)]);
    expect(both.filter((r) => r.status === "fulfilled").length).toBeGreaterThan(0);
    const rows = await withWorkspace(actor.workspaceId, (tx) => tx.select({ v: voters.id, p: picks.nomineeId }).from(voters).innerJoin(picks, eq(picks.voterId, voters.id)).where(eq(voters.ballotId, made.id)));
    expect(rows).toHaveLength(1);
  });
  it("two people finish the count at once: one result", async () => {
    const made = await openBallot(actor);
    const [c] = made.tree[0]!.categories;
    await readers(made, c!.id, c!.nominees[0]!.id, 2);
    const ballot = await close(actor, made.id);
    const second = await actorFor(actor.workspaceId, null, "Lee");
    const both = await Promise.allSettled([finishCount(actor, ballot), finishCount(second, ballot)]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await readCount(await now(made.id))).lines.filter((l) => l.action === "finished")).toHaveLength(1);
    expect(phaseOf(await now(made.id))).toBe("counted");
  });
});
