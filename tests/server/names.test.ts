import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/server/db/client";
import { picks } from "@/server/db/schema";
import { advance, createBallot, createPoll, getBallot, publishBallot, readTree, saveTree, treeFromSet } from "@/server/services/ballots";
import { progress } from "@/server/services/count";
import { readCount } from "@/server/services/countpage";
import { approveNames, closeReport, listNames, listReports, mergeNames, moveName, namesReady, removeName, reportName, takeFinalists } from "@/server/services/names";
import { suggest } from "@/server/services/voting";
import type { Actor } from "@/server/services/workspaces";
import { toLocal } from "@/lib/dates";
import { mailSettled } from "@/server/email/send";
import { clearCookies, close, DAY, mailTo, openBallot, paidPlan, paper, person, seen, setBallot, vote } from "./helpers";

let actor: Actor;
let owner: string;
beforeEach(async () => {
  clearCookies();
  const p = await person();
  await paidPlan(p.workspaceId, "county");
  actor = p.actor;
  owner = p.email;
});
const now = async (id: string) => (await getBallot(actor.workspaceId, id)).ballot;
const EMPTY = [{ name: "Food", categories: ["Pizza", "Coffee"].map((name) => ({ name, nominees: [] as { name: string }[] })) }];

describe("nominating and tidying up", () => {
  it("AC12 and AC13 suggest approved names only, however they are typed", async () => {
    const { id, page, tree } = await openBallot(actor, { rules: { nominations: true }, tree: EMPTY });
    const [pizza] = tree[0]!.categories;
    await vote(page, "nom1@example.com", {}, { names: { [pizza!.id]: "Joe's Pizza" } });
    expect(await suggest((await seen(actor, id)).page, pizza!.id, "joes")).toEqual([]);
    const [c] = await listNames(actor.workspaceId, id);
    expect(c!.names.map((n) => [n.name, n.nominations, n.status])).toEqual([["Joe's Pizza", 1, "proposed"]]);
    await approveNames(actor, await now(id), [c!.names[0]!.id]);
    for (const typed of ["joes pizza", "JOE'S", "joe"]) expect((await suggest((await seen(actor, id)).page, pizza!.id, typed)), typed).toEqual(["Joe's Pizza"]);
    // Typed again with small differences, it is the same name.
    await vote(page, "nom2@example.com", {}, { names: { [pizza!.id]: "joes  pizza" } });
    expect((await listNames(actor.workspaceId, id))[0]!.names.map((n) => n.nominations)).toEqual([2]);
  });

  it("AC30 merging adds the nominations and loses none", async () => {
    const { id, page, tree } = await openBallot(actor, { rules: { nominations: true }, tree: EMPTY });
    const [pizza, coffee] = tree[0]!.categories;
    const typed = ["Joe's Pizza", "Joe's Pizzeria", "Joes Pizza Place", "Joe's Pizza", "Aldo's"];
    for (const [i, name] of typed.entries()) await vote(page, `m${i}@example.com`, {}, { names: { [pizza!.id]: name } });
    let list = (await listNames(actor.workspaceId, id)).find((c) => c.id === pizza!.id)!;
    const byName = (n: string) => list.names.find((x) => x.name === n)!.id;
    expect(await mergeNames(actor, await now(id), byName("Joe's Pizza"), [byName("Joe's Pizzeria"), byName("Joes Pizza Place")])).toBeGreaterThan(0);
    list = (await listNames(actor.workspaceId, id)).find((c) => c.id === pizza!.id)!;
    expect(list.names.map((n) => [n.name, n.nominations]).sort()).toEqual([["Aldo's", 1], ["Joe's Pizza", 4]]);
    const rows = await (await database()).select().from(picks).where(eq(picks.ballotId, id));
    expect(rows).toHaveLength(5);
    // The merged spelling keeps pointing at the name that stayed.
    await vote(page, "m9@example.com", {}, { names: { [pizza!.id]: "Joe's Pizzeria" } });
    list = (await listNames(actor.workspaceId, id)).find((c) => c.id === pizza!.id)!;
    expect(list.names.find((n) => n.name === "Joe's Pizza")!.nominations).toBe(5);
    await moveName(actor, await now(id), byName("Aldo's"), coffee!.id);
    expect((await listNames(actor.workspaceId, id)).find((c) => c.id === coffee!.id)!.names.map((n) => [n.name, n.nominations])).toEqual([["Aldo's", 1]]);
  });

  it("AC30 a move that would lose nominations asks first", async () => {
    const { id, page, tree } = await openBallot(actor, { rules: { nominations: true }, tree: EMPTY });
    const [bakery, cafe] = tree[0]!.categories;
    for (const i of [1, 2]) await vote(page, `both${i}@example.com`, {}, { names: { [bakery!.id]: "Flour Power", [cafe!.id]: "Cafe Uno" } });
    await vote(page, "one@example.com", {}, { names: { [bakery!.id]: "Flour Power" } });
    const numbers = async () => Object.fromEntries((await listNames(actor.workspaceId, id)).flatMap((c) => c.names.map((n) => [`${c.name}: ${n.name}`, n.nominations])));
    const before = await numbers();
    const flour = (await listNames(actor.workspaceId, id)).find((c) => c.id === bakery!.id)!.names[0]!.id;
    expect(await moveName(actor, await now(id), flour, cafe!.id)).toEqual({ lost: 2 });
    expect(await numbers()).toEqual(before);
    expect(await moveName(actor, await now(id), flour, cafe!.id, true)).toEqual({ lost: 0 });
    expect(Object.values(await numbers()).sort()).toEqual([1, 2]);
  });

  it("AC31 the list is approved before voting opens, removals need a listed reason", async () => {
    const { id, publication, page, tree } = await openBallot(actor, { rules: { nominations: true, finalists: 2 }, tree: EMPTY });
    const [pizza] = tree[0]!.categories;
    const votes = { "One Pizza": 3, "Two Pizza": 2, "Three Pizza": 1 };
    let i = 0;
    for (const [name, n] of Object.entries(votes)) for (let k = 0; k < n; k++) await vote(page, `f${i++}@example.com`, {}, { names: { [pizza!.id]: name } });
    await expect(namesReady(actor, await now(id))).rejects.toThrow("after nominations end");
    await setBallot(id, { nominateUntil: new Date(Date.now() - 1000), voteFrom: new Date(Date.now() - 500) });
    // Voting cannot open by itself while names are waiting.
    expect((await getBallot(actor.workspaceId, id)).phase).toBe("tidy");
    await expect(namesReady(actor, await now(id))).rejects.toThrow("3 names are still waiting");
    expect(await takeFinalists(actor, await now(id))).toMatchObject({ on: 2 });
    const left = (await listNames(actor.workspaceId, id))[0]!.names.find((n) => n.name === "Three Pizza")!;
    if (left.status === "proposed") {
      await expect(removeName(actor, await now(id), left.id, "I do not like them")).rejects.toThrow("Choose a reason");
      await removeName(actor, await now(id), left.id, "place");
    }
    await namesReady(actor, await now(id));
    await advance(await now(id), publication);
    const after = await getBallot(actor.workspaceId, id);
    expect(after.phase).toBe("vote");
    // Coffee had no names, so nobody can vote there and it left the ballot.
    expect((await readTree(actor.workspaceId, id))[0]!.categories.map((c) => c.name)).toEqual(["Pizza"]);
    // Nominations are never added to the votes.
    expect((await progress(actor.workspaceId, id)).votes).toBe(0);
    const lines = (await readCount(after.ballot)).lines;
    expect(lines.some((l) => l.action === "names_ready")).toBe(true);
    expect(JSON.stringify(lines)).not.toContain("Three Pizza");
  });

  it("AC59 a report reaches the publisher and is kept, with the person's words only at the desk", async () => {
    const { page, tree, id } = await openBallot(actor);
    const n = tree[0]!.categories[0]!.nominees[0]!;
    await reportName(page, n.id, { kind: "remove", message: "We do not want this.", email: "shop@example.com" });
    await mailSettled();
    expect((await mailTo(owner, "report"))[0]!.body).toContain("We do not want this.");
    const [r] = await listReports(actor.workspaceId, id);
    expect(r!.r).toMatchObject({ kind: "remove", status: "open" });
    await closeReport(actor, r!.r.id);
    expect(await listReports(actor.workspaceId, id)).toHaveLength(0);
  });
});

describe("limits and drafts", () => {
  it("AC51 each limit of a plan is refused by the server", async () => {
    const f = await person("Free");
    const p1 = await paper(f.actor);
    await expect(paper(f.actor, "Second Paper")).rejects.toThrow("The Free plan covers 1 publication");
    const make = async () => {
      const id = await createBallot(f.actor, { publicationId: p1.id, title: "Best of Harborton", year: 2027, tree: [{ name: "Food", categories: [{ name: "Pizza", nominees: [{ name: "A" }, { name: "B" }] }] }], way: "ready" });
      const { ballot } = await getBallot(f.workspaceId, id);
      const { rules } = ballot;
      await setBallot(id, { rules: { ...rules, nominations: false }, voteFrom: new Date(Date.now() - 1000), voteUntil: new Date(Date.now() + 9 * DAY) });
      return (await getBallot(f.workspaceId, id)).ballot;
    };
    const [a, b] = [await make(), await make()];
    expect(a.slug).not.toBe(b.slug);
    await publishBallot(f.actor, a, p1);
    await expect(publishBallot(f.actor, b, p1)).rejects.toThrow("The Free plan covers 1 open ballot");
    await expect(createPoll(f.actor, { publicationId: p1.id, question: "Which park?", answers: ["North", "South"], until: toLocal(new Date(Date.now() + 2 * DAY), p1.timezone) })).rejects.toThrow("1 open ballot");
  });

  it("AC28 a ready set gives a full draft, and later edits keep what stayed", async () => {
    const p = await paper(actor);
    const id = await createBallot(actor, { publicationId: p.id, title: "Best of Harborton", year: 2027, tree: treeFromSet("town"), way: "ready" });
    const tree = await readTree(actor.workspaceId, id);
    expect(tree.length).toBeGreaterThan(5);
    const keep = tree[0]!.categories[0]!;
    await saveTree(actor, await now(id), [{ id: tree[0]!.id, name: "Renamed", categories: [{ ...keep, name: "New name" }, { name: "Extra", nominees: [{ name: "Shop" }] }] }]);
    const after = await readTree(actor.workspaceId, id);
    expect(after).toHaveLength(1);
    expect(after[0]!.categories.map((c) => c.name)).toEqual(["New name", "Extra"]);
    expect(after[0]!.categories[0]!.id).toBe(keep.id);
  });
});

describe("AC45 short polls", () => {
  it("take votes by the same rules and show the result by themselves at the end", async () => {
    const p = await paper(actor);
    const poll = { publicationId: p.id, question: "Which park needs a playground first?", until: toLocal(new Date(Date.now() + 2 * DAY), p.timezone) };
    await expect(createPoll(actor, { ...poll, answers: ["North park", "South park", "north park"] })).rejects.toThrow("Two of the answers are the same");
    const { id } = await createPoll(actor, { ...poll, answers: ["North park", "South park"] });
    const { page, tree } = await seen(actor, id);
    expect(tree[0]!.categories[0]!.nominees).toHaveLength(2);
    const cat = tree[0]!.categories[0]!;
    for (let i = 0; i < 3; i++) await vote(page, `poll${i}@example.com`, { [cat.id]: cat.nominees[i ? 1 : 0]!.id });
    await expect(vote(page, "x@mailinator.com", { [cat.id]: cat.nominees[0]!.id })).rejects.toThrow("Throwaway");
    await close(actor, id);
    const { ballot, phase } = await getBallot(actor.workspaceId, id);
    expect(phase).toBe("winners");
    expect(ballot.result!.categories[0]!.winners[0]).toMatchObject({ votes: 2, place: 1 });
  });
});
