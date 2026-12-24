import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { nameKey } from "@/lib/names";
import { moment } from "@/lib/dates";
import { CHEATS, INVENTED, inventVoters, type Invented, type InventedVoter } from "@/integrity/invent";
import { database, withWorkspace, type Tx } from "../db/client";
import { ballots, categories, events, groups, nominees, picks, voters } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { closeVoting } from "./count";
import type { Ballot, Publication } from "./public";
import { addLine } from "./record";
import { finalStatus } from "./result";
import { readTree } from "./ballots";
import type { Actor } from "./workspaces";

const DAY = 86_400_000;

/** Puts invented voters into a ballot, with the same facts that are kept about real ones. */
export async function writeInvented(tx: Tx, actor: Actor, ballotId: string, people: InventedVoter[], receipt: (id: string) => string): Promise<void> {
  const base = { workspaceId: actor.workspaceId, ballotId };
  const rows = people.map((p) => ({ p, id: randomUUID() }));
  for (let i = 0; i < rows.length; i += 400) {
    const part = rows.slice(i, i + 400);
    await tx.insert(voters).values(part.map(({ p, id }) => ({ ...base, id, phase: "vote" as const, email: actor.vault.sealJson(p.mail.box, `voter:${ballotId}`), emailCode: `invented:${p.mail.box}`, receipt: receipt(id), trace: { opened: Math.round(p.opened), activeMs: p.activeMs, mail: { ...p.mail, box: "" }, net: p.net, device: p.device }, country: p.net.country, region: p.net.region, invented: p.kind, createdAt: new Date(p.confirmed) })));
    const chosen = part.flatMap(({ p, id }) => Object.entries(p.picks).map(([categoryId, nomineeId]) => ({ ...base, voterId: id, categoryId, nomineeId, day: "2000-01-01", createdAt: new Date(p.confirmed) })));
    for (let k = 0; k < chosen.length; k += 1_000) await tx.insert(picks).values(chosen.slice(k, k + 1_000));
  }
}

/** A private copy of the ballot, full of invented voters, with voting just closed. The one before it is thrown away. */
export async function startPractice(actor: Actor, ballot: Ballot, publication: Publication, seed = randomInt(1, 2 ** 31)): Promise<string> {
  if (ballot.practiceOf || ballot.kind === "poll") throw new Problem("A practice run starts from a ballot.", "conflict");
  const tree = await readTree(actor.workspaceId, ballot.id);
  const all = tree.flatMap((g) => g.categories);
  if (!all.length) throw new Problem("Add at least one category first.");
  const now = Date.now();
  const id = randomUUID();
  const base = { workspaceId: actor.workspaceId, ballotId: id };
  const [from, until] = [new Date(now - 14 * DAY), new Date(now - 60_000)];
  const made = await withWorkspace(actor.workspaceId, async (tx) => {
    await tx.delete(ballots).where(eq(ballots.practiceOf, ballot.id));
    const [copy] = await tx.insert(ballots).values({ id, workspaceId: actor.workspaceId, publicationId: ballot.publicationId, practiceOf: ballot.id, title: ballot.title, intro: ballot.intro, year: ballot.year, slug: `practice-${id.slice(0, 13)}`, rules: { ...ballot.rules, nominations: false, frequency: "once", minCategories: 1 }, voteFrom: from, voteUntil: until, publishedAt: new Date(now - 15 * DAY), namesReadyAt: from, openedAt: from }).returning();
    // Forty categories are enough to see how it works, and keep it quick.
    const g = tree.slice(0, 60).map((x, i) => ({ ...base, id: randomUUID(), name: x.name, position: i, old: x.id }));
    await tx.insert(groups).values(g.map(({ old: _, ...x }) => x));
    const c = tree.flatMap((x) => x.categories.map((y) => ({ y, groupId: g.find((z) => z.old === x.id)!.id }))).slice(0, 40).map((x, i) => ({ ...base, id: randomUUID(), name: x.y.name, position: i, groupId: x.groupId, names: x.y.nominees.map((n) => n.name) }));
    await tx.insert(categories).values(c.map(({ names: _, ...x }) => x));
    const n = c.flatMap((x) => {
      // Real names stay out of it: nobody should see an invented result next to a real shop.
      const names = Array.from({ length: Math.min(6, Math.max(4, x.names.length)) }, (_, i) => `Example ${"ABCDEF"[i]}`);
      return names.map((name) => ({ ...base, id: randomUUID(), categoryId: x.id, name, nameKey: nameKey(name), status: "approved" as const }));
    });
    for (let i = 0; i < n.length; i += 500) await tx.insert(nominees).values(n.slice(i, i + 500));
    await addLine(tx, copy!, "The publisher", "published", { closes: moment(until, publication.timezone) }, new Date(now - 15 * DAY));
    const r = copy!.rules;
    await addLine(tx, copy!, "The calendar", "opened", { names: n.length, frequency: r.frequency, at_least: r.minCategories, places: r.places, paper: r.paper, votes_shown: r.showVotes, bought_shown: r.showBought, advertisers_shown: r.showAdvertisers, closes: moment(until, publication.timezone) }, from);

    const people = inventVoters(c.map((x) => ({ id: x.id, names: n.filter((y) => y.categoryId === x.id).map((y) => y.id) })), { country: publication.country, region: publication.region, zone: publication.timezone }, from.getTime(), until.getTime(), seed);
    await writeInvented(tx, actor, id, people, (n) => `PRACTICE-${n.slice(0, 18)}`);
    return copy!;
  });
  await closeVoting(made, new Date(now));
  return id;
}

/** The moment the product is understood: a full count page of the publisher's own ballot has been opened. Counted once per run. */
export async function practiceSeen(workspaceId: string, ballotId: string): Promise<void> {
  const db = await database();
  const [seen] = await db.select({ id: events.id }).from(events).where(and(eq(events.name, "practice_run"), eq(events.path, ballotId))).limit(1);
  if (!seen) await track("practice_run", { workspaceId, path: ballotId });
}

export interface PracticeTruth {
  kind: Invented;
  label: string;
  cheat: boolean;
  all: number;
  counted: number;
  held: number;
  aside: number;
}
/** What a real count can never show: who really cheated, next to what was found. */
export async function practiceTruth(workspaceId: string, ballotId: string): Promise<PracticeTruth[]> {
  const rows = await withWorkspace(workspaceId, (tx) => tx.select({ kind: voters.invented, status: voters.status, decision: voters.decision, n: sql<number>`count(*)::int` }).from(voters).where(and(eq(voters.ballotId, ballotId), eq(voters.phase, "vote"))).groupBy(voters.invented, voters.status, voters.decision));
  return (Object.keys(INVENTED) as Invented[]).map((kind) => {
    const own = rows.filter((r) => r.kind === kind);
    const sum = (s: string) => own.filter((r) => finalStatus(r.status, r.decision) === s).reduce((t, r) => t + r.n, 0);
    return { kind, label: INVENTED[kind], cheat: CHEATS.includes(kind), all: own.reduce((t, r) => t + r.n, 0), counted: sum("counted"), held: sum("check"), aside: sum("aside") };
  }).filter((x) => x.all);
}
