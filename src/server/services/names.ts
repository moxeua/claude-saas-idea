import "server-only";
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { phaseOf, REMOVE_REASONS, type RemoveReason } from "@/lib/ballot";
import { hasLink, likeness, lookalikes, nameKey } from "@/lib/names";
import { renameCall } from "./calls";
import { withWorkspace, type Tx } from "../db/client";
import { ballots, categories, nominees, orders, picks, reports, shops } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { sendEmail } from "../email/send";
import { limit } from "../limits";
import { origin } from "../network";
import { emailField } from "./accounts";
import { forget, hold, type Ballot, type PublicBallot } from "./public";
import { addLine, resultMark } from "./record";
import { ownerEmails } from "./usage";
import { listOf } from "./voting";
import type { Actor } from "./workspaces";

export interface NameRow {
  id: string;
  name: string;
  status: "proposed" | "approved" | "removed";
  /** How many readers nominated it. */
  nominations: number;
  source: "staff" | "reader" | "last_year";
  shop: string | null;
  removedReason: RemoveReason | null;
  /** Who took it off. A name that Fairest took off cannot be put back by the publisher. */
  removedBy: "publisher" | "fairest" | null;
}
export interface NameCategory {
  id: string;
  name: string;
  group: string;
  names: NameRow[];
  /** Pairs that look like the same place, among the most nominated names. */
  alike: [string, string][];
}

/** The names of a ballot for the tidying page. Nominations are shown, votes never. */
export async function listNames(workspaceId: string, ballotId: string): Promise<NameCategory[]> {
  return withWorkspace(workspaceId, async (tx) => {
    const cats = await tx.select({ id: categories.id, name: categories.name, group: sql<string>`(select g.name from groups g where g.id = ${categories.groupId})` }).from(categories).where(eq(categories.ballotId, ballotId)).orderBy(categories.position);
    const rows = await tx
      .select({ id: nominees.id, categoryId: nominees.categoryId, name: nominees.name, status: nominees.status, source: nominees.source, shop: shops.name, removedReason: nominees.removedReason, removedBy: nominees.removedBy, nominations: sql<number>`(select count(*)::int from picks p join voters v on v.id = p.voter_id where p.nominee_id = ${nominees.id} and v.phase = 'nominate')` })
      .from(nominees)
      .leftJoin(shops, eq(shops.id, nominees.shopId))
      .where(and(eq(nominees.ballotId, ballotId), inArray(nominees.status, ["proposed", "approved", "removed"])));
    return cats.map((c) => {
      const names = rows.filter((r) => r.categoryId === c.id).map(({ categoryId: _, ...r }) => r as NameRow).sort((a, b) => Number(a.status === "removed") - Number(b.status === "removed") || b.nominations - a.nominations || a.name.localeCompare(b.name));
      return { ...c, names, alike: lookalikes(names.filter((n) => n.status !== "removed").slice(0, 400)).map(([a, b]) => [a.id, b.id] as [string, string]) };
    });
  });
}

const id = z.uuid();
const ids = z.array(id).min(1, "Choose at least one name.").max(2_000);
const early = ["draft", "soon", "nominate", "tidy"];
const TAKEN_OFF = "Fairest took this name off the ballot, so it cannot come back here. Write to us if you think that is wrong.";
const typedName = z.string().trim().min(1, "Write a name.").max(100).refine((v) => !hasLink(v), "Write the name only, without a web address.");
/** What Fairest took off stays off, also under a new entry or by changing another name into it. */
export async function mustNotBeBarred(tx: Tx, categoryId: string, names: string[]): Promise<void> {
  if (!names.length) return;
  const [barred] = await tx.select({ name: nominees.name }).from(nominees).where(and(eq(nominees.categoryId, categoryId), eq(nominees.removedBy, "fairest"), inArray(nominees.nameKey, names.map(nameKey)))).limit(1);
  if (barred) throw new Problem(`${barred.name}: ${TAKEN_OFF}`, "conflict");
}
/** The same for a whole list of categories: one that was deleted and written again is still the same category to a reader. */
export async function mustNotReturn(tx: Tx, ballotId: string, tree: { categories: { id?: string; name: string; nominees: { name: string }[] }[] }[]): Promise<void> {
  const barred = await tx.select({ name: nominees.name, key: nominees.nameKey, id: categories.id, category: categories.name }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(eq(nominees.ballotId, ballotId), eq(nominees.removedBy, "fairest")));
  if (!barred.length) return;
  for (const c of tree.flatMap((g) => g.categories)) for (const b of barred) if ((c.id === b.id || nameKey(c.name) === nameKey(b.category)) && c.nominees.some((n) => nameKey(n.name) === b.key)) throw new Problem(`${b.name}: ${TAKEN_OFF}`, "conflict");
}
function mustBeEarly(ballot: Ballot) {
  if (!early.includes(phaseOf(ballot))) throw new Problem("Voting has opened, so the names stay as they are. A name can still be taken off with a reason.", "conflict");
}
async function categoryName(tx: Tx, categoryId: string): Promise<string> {
  return (await tx.select({ name: categories.name }).from(categories).where(eq(categories.id, categoryId)))[0]?.name ?? "";
}

export async function approveNames(actor: Actor, ballot: Ballot, list: string[]): Promise<number> {
  const chosen = ids.parse(list);
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    mustBeEarly(await hold(tx, ballot));
    return (await tx.update(nominees).set({ status: "approved" }).where(and(eq(nominees.ballotId, ballot.id), inArray(nominees.id, chosen), eq(nominees.status, "proposed"))).returning({ id: nominees.id })).length;
  });
  forget(ballot.id);
  return n;
}

/** The most nominated names of every category go on, the rest are taken off. Names with the same number as the last one go on too. */
export async function takeFinalists(actor: Actor, ballot: Ballot): Promise<{ on: number; off: number }> {
  const mustBeTidy = (b: Ballot) => { if (phaseOf(b) !== "tidy") throw new Problem("Finalists are chosen after nominations end and before voting opens.", "conflict"); };
  mustBeTidy(ballot);
  const all = await listNames(actor.workspaceId, ballot.id);
  const on: string[] = [];
  const off: string[] = [];
  for (const c of all) {
    const live = c.names.filter((n) => n.status !== "removed");
    const last = live[ballot.rules.finalists - 1]?.nominations ?? 0;
    // A bought or claimed entry stays: the shop is on the ballot already.
    for (const n of live) (n.nominations >= last || live.length <= ballot.rules.finalists || n.shop ? on : off).push(n.id);
  }
  await withWorkspace(actor.workspaceId, async (tx) => {
    mustBeTidy(await hold(tx, ballot));
    if (on.length) await tx.update(nominees).set({ status: "approved" }).where(inArray(nominees.id, on));
    if (off.length) await tx.update(nominees).set({ status: "removed", removedReason: null }).where(inArray(nominees.id, off));
    await addLine(tx, ballot, "The publisher", "finalists", { places: ballot.rules.finalists, on: on.length, off: off.length });
  });
  forget(ballot.id);
  return { on: on.length, off: off.length };
}

export async function addName(actor: Actor, ballot: Ballot, categoryId: string, typed: string): Promise<void> {
  const name = typedName.parse(typed);
  await withWorkspace(actor.workspaceId, async (tx) => {
    mustBeEarly(await hold(tx, ballot));
    await mustNotBeBarred(tx, id.parse(categoryId), [name]);
    const [row] = await tx.insert(nominees).values({ workspaceId: actor.workspaceId, ballotId: ballot.id, categoryId: id.parse(categoryId), name, nameKey: nameKey(name), status: "approved" }).onConflictDoNothing().returning({ id: nominees.id });
    if (!row) throw new Problem("This name is already in the category.", "conflict");
    if (ballot.publishedAt) await addLine(tx, ballot, "The publisher", "added", { category: await categoryName(tx, categoryId) });
  });
  forget(ballot.id);
}
/**
 * Once people have voted, only the spelling can be put right, and only until the count is finished. The new spelling is compared with the
 * names as they stood when voting opened, never with the last correction, so that many small steps lead nowhere either.
 */
export async function renameName(actor: Actor, ballot: Ballot, nomineeId: string, typed: string): Promise<void> {
  const name = typedName.parse(typed);
  await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    if (now.finishedAt) throw new Problem("The count is finished, so the spellings stay as they are. Write to us if one is wrong.", "conflict");
    const opened = !early.includes(phaseOf(now));
    const [me] = await tx.select().from(nominees).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, ballot.id)));
    if (!me) throw new Problem("This name does not exist.", "not_found");
    const [other] = await tx.select({ id: nominees.id }).from(nominees).where(and(eq(nominees.categoryId, me.categoryId), eq(nominees.nameKey, nameKey(name)), inArray(nominees.status, ["proposed", "approved"]), sql`${nominees.id} <> ${me.id}`));
    if (me.removedBy !== "fairest") await mustNotBeBarred(tx, me.categoryId, [name]);
    if (other) throw new Problem(opened ? "Another name in this category is the same." : "Another name in this category is the same. Merge the two instead.", "conflict");
    if (opened && name !== me.name) {
      const rivals = await tx.select({ name: sql<string>`coalesce(${nominees.openingName}, ${nominees.name})` }).from(nominees).where(and(eq(nominees.categoryId, me.categoryId), inArray(nominees.status, ["approved", "removed"]), sql`${nominees.id} <> ${me.id}`));
      const near = likeness(me.openingName ?? me.name, name);
      if (near < 0.6 || rivals.some((r) => likeness(r.name, name) >= near)) throw new Problem("After voting has opened only the spelling can be put right. This looks like a different name.", "conflict");
      await addLine(tx, ballot, "The publisher", "respelled", { category: await categoryName(tx, me.categoryId) });
    }
    await tx.update(nominees).set({ name, nameKey: nameKey(name), ...(opened ? { openingName: me.openingName ?? me.name } : {}) }).where(eq(nominees.id, me.id));
    await renameCall(tx, me.ballotId, me.nameKey, nameKey(name));
  });
  forget(ballot.id);
}

/** Joins names that mean the same place. Every nomination moves along, none is lost. */
export async function mergeNames(actor: Actor, ballot: Ballot, into: string, from: string[]): Promise<number> {
  const list = ids.parse(from).filter((x) => x !== into);
  return withWorkspace(actor.workspaceId, async (tx) => {
    mustBeEarly(await hold(tx, ballot));
    const rows = await tx.select().from(nominees).where(and(eq(nominees.ballotId, ballot.id), inArray(nominees.id, [id.parse(into), ...list]))).for("update");
    const target = rows.find((r) => r.id === into);
    if (!target || target.status === "merged" || rows.some((r) => r.categoryId !== target.categoryId)) throw new Problem("Only names of the same category can be merged.");
    if (rows.some((r) => r.removedBy === "fairest")) throw new Problem(TAKEN_OFF, "conflict");
    const others = rows.filter((r) => r.id !== into).map((r) => r.id);
    if (!others.length) throw new Problem("Choose two names to merge.");
    // One reader has one pick per category, so moving picks inside a category cannot collide.
    const moved = await tx.update(picks).set({ nomineeId: into }).where(inArray(picks.nomineeId, others)).returning({ v: picks.voterId });
    await tx.update(orders).set({ nomineeId: into }).where(inArray(orders.nomineeId, others));
    await tx.update(nominees).set({ status: "merged", mergedInto: into }).where(inArray(nominees.id, others));
    await tx.update(nominees).set({ mergedInto: into }).where(inArray(nominees.mergedInto, others));
    const shop = target.shopId ?? rows.find((r) => r.shopId)?.shopId ?? null;
    const status = rows.some((r) => r.status === "approved") ? "approved" : target.status;
    await tx.update(nominees).set({ shopId: shop, status }).where(eq(nominees.id, into));
    if (ballot.publishedAt) await addLine(tx, ballot, "The publisher", "joined", { category: await categoryName(tx, target.categoryId), names: others.length + 1, nominations: moved.length });
    forget(ballot.id);
    return moved.length;
  });
}

/**
 * Moves a name to another category. A reader has one nomination there, so whoever already named somebody else keeps that, and the one that
 * would move is lost. Without `sure` nothing moves when that happens to anybody, and the number comes back to be asked about.
 */
export async function moveName(actor: Actor, ballot: Ballot, nomineeId: string, categoryId: string, sure = false): Promise<{ lost: number }> {
  const lost = await withWorkspace(actor.workspaceId, async (tx) => {
    mustBeEarly(await hold(tx, ballot));
    const [me] = await tx.select().from(nominees).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, ballot.id)));
    const [to] = await tx.select().from(categories).where(and(eq(categories.id, id.parse(categoryId)), eq(categories.ballotId, ballot.id)));
    if (!me || !to) throw new Problem("This name or category does not exist.", "not_found");
    if (me.categoryId === to.id) return 0;
    if (me.removedBy === "fairest") throw new Problem(TAKEN_OFF, "conflict");
    await mustNotBeBarred(tx, to.id, [me.name]);
    let [there] = await tx.select({ id: nominees.id }).from(nominees).where(and(eq(nominees.categoryId, to.id), eq(nominees.nameKey, me.nameKey), inArray(nominees.status, ["proposed", "approved"])));
    const [taken] = listOf<{ n: number }>(await tx.execute(sql`select count(*)::int as n from picks p where p.nominee_id = ${me.id} and exists (select from picks q where q.voter_id = p.voter_id and q.category_id = ${to.id} and q.day = p.day and q.nominee_id is distinct from ${there?.id ?? null}::uuid)`));
    if (taken!.n && !sure) return taken!.n;
    there ??= (await tx.insert(nominees).values({ workspaceId: me.workspaceId, ballotId: me.ballotId, categoryId: to.id, name: me.name, nameKey: me.nameKey, status: me.status === "removed" ? "proposed" : me.status, source: me.source, shopId: me.shopId, about: me.about, link: me.link, imageId: me.imageId }).returning({ id: nominees.id }))[0]!;
    await tx.execute(sql`insert into picks (ballot_id, workspace_id, voter_id, category_id, nominee_id, day, created_at) select ballot_id, workspace_id, voter_id, ${to.id}, ${there.id}, day, created_at from picks where nominee_id = ${me.id} on conflict do nothing`);
    await tx.delete(picks).where(eq(picks.nomineeId, me.id));
    await tx.update(orders).set({ nomineeId: there.id, categoryId: to.id }).where(eq(orders.nomineeId, me.id));
    await tx.update(nominees).set({ status: "merged", mergedInto: null }).where(eq(nominees.id, me.id));
    if (ballot.publishedAt) await addLine(tx, ballot, "The publisher", "moved", { from: await categoryName(tx, me.categoryId), to: to.name });
    return 0;
  });
  if (!lost) forget(ballot.id);
  return { lost };
}

/** Takes a name off. After voting closed only we can do that, for legal reasons. The record says that it happened and why, never how many votes the name had: while people vote, that would open the sealed standings one name at a time. */
export async function removeName(actor: Pick<Actor, "workspaceId">, ballot: Ballot, nomineeId: string, reason: string, by: "The publisher" | "Fairest" = "The publisher"): Promise<void> {
  if (!Object.hasOwn(REMOVE_REASONS, reason)) throw new Problem("Choose a reason from the list.");
  await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    const phase = phaseOf(now);
    if (by === "The publisher" && !early.includes(phase) && phase !== "vote") throw new Problem("Voting has closed, so no name can be taken off any more. Write to us if there is a legal reason.", "conflict");
    const [me] = await tx.select().from(nominees).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, ballot.id))).for("update");
    if (!me || me.status === "merged") throw new Problem("This name does not exist.", "not_found");
    const removedBy = by === "Fairest" ? "fairest" : (me.removedBy ?? "publisher");
    await tx.update(nominees).set({ status: "removed", removedReason: reason as RemoveReason, removedAfterOpening: !early.includes(phase), removedBy }).where(eq(nominees.id, me.id));
    const result = now.result && { ...now.result, categories: now.result.categories.map((c) => ({ ...c, winners: c.winners.filter((w) => w.nomineeId !== me.id) })) };
    if (result) await tx.update(ballots).set({ result }).where(eq(ballots.id, ballot.id));
    if (now.publishedAt) await addLine(tx, ballot, by, "removed", { category: await categoryName(tx, me.categoryId), reason, ...(result ? { result: resultMark(result) } : {}) });
  });
  forget(ballot.id);
}
/** A name taken off by mistake can come back while people still vote. Its votes were kept all along. */
export async function restoreName(actor: Actor, ballot: Ballot, nomineeId: string): Promise<void> {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    if (phaseOf(now) !== "vote") mustBeEarly(now);
    const [me] = await tx.select({ by: nominees.removedBy }).from(nominees).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, ballot.id)));
    if (me?.by === "fairest") throw new Problem(TAKEN_OFF, "conflict");
    const [row] = await tx.update(nominees).set({ status: "approved", removedReason: null, removedAfterOpening: false, removedBy: null }).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, ballot.id), eq(nominees.status, "removed"))).returning({ c: nominees.categoryId });
    if (row && ballot.publishedAt) await addLine(tx, ballot, "The publisher", "restored", { category: await categoryName(tx, row.c) });
  });
  forget(ballot.id);
}

/** The staff's yes to the list. Voting opens at the planned time, or at once when that has passed. */
export async function namesReady(actor: Actor, ballot: Ballot): Promise<void> {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    if (phaseOf(now) !== "tidy") throw new Problem("The names can be approved after nominations end.", "conflict");
    if (now.namesReadyAt) return;
    const [open] = await tx.select({ n: count() }).from(nominees).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "proposed")));
    if (open!.n) throw new Problem(`${open!.n} ${open!.n === 1 ? "name is" : "names are"} still waiting. Approve or take them off first.`);
    const thin = await tx.execute(sql`select c.id from categories c where c.ballot_id = ${ballot.id} and not exists (select from nominees n where n.category_id = c.id and n.status = 'approved')`);
    const empty = (Array.isArray(thin) ? thin : (thin as unknown as { rows: { id: string }[] }).rows).map((r) => String((r as { id: string }).id));
    const [all] = await tx.select({ n: count() }).from(categories).where(eq(categories.ballotId, ballot.id));
    if (empty.length === all!.n) throw new Problem("There is no name on the ballot yet.");
    // Nobody can vote in a category without names, so it leaves the ballot.
    if (empty.length) await tx.delete(picks).where(inArray(picks.categoryId, empty));
    if (empty.length) await tx.delete(categories).where(inArray(categories.id, empty));
    const [marked] = await tx.update(ballots).set({ namesReadyAt: new Date() }).where(and(eq(ballots.id, ballot.id), isNull(ballots.namesReadyAt))).returning({ id: ballots.id });
    if (marked) await addLine(tx, ballot, "The publisher", "names_ready", { categories: all!.n - empty.length, dropped: empty.length });
  });
  forget(ballot.id);
}

// ---- Reports from the public page ----

export const REPORT_KINDS = { wrong: "Something is wrong with this entry", remove: "I am this business or person and do not want to be listed", abuse: "Offensive or unlawful" } as const;
export async function reportName(b: PublicBallot, nomineeId: string, input: { kind: string; message: string; email: string }): Promise<void> {
  const kind = z.enum(["wrong", "remove", "abuse"], { message: "Choose what it is about." }).parse(input.kind);
  const message = z.string().trim().min(5, "Write a short sentence.").max(1_000).parse(input.message);
  const email = emailField.parse(input.email);
  await limit(`report:${(await origin()).address}`, 10, 86_400);
  const name = await withWorkspace(b.ballot.workspaceId, async (tx) => {
    const [n] = await tx.select({ id: nominees.id, name: nominees.name }).from(nominees).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, b.ballot.id)));
    if (!n) throw new Problem("This entry does not exist.", "not_found");
    await tx.insert(reports).values({ workspaceId: b.ballot.workspaceId, ballotId: b.ballot.id, nomineeId: n.id, kind, message, email });
    return n.name;
  });
  for (const o of await ownerEmails(b.ballot.workspaceId)) await sendEmail(o.email, "report", { title: b.ballot.title, name, kind: REPORT_KINDS[kind], message, email, ballotId: b.ballot.id }, { workspaceId: b.ballot.workspaceId, replyTo: email });
  await track("report_received", { workspaceId: b.ballot.workspaceId }, { kind });
}
export const listReports = (workspaceId: string, ballotId?: string) => withWorkspace(workspaceId, (tx) => tx.select({ r: reports, name: nominees.name, ballot: ballots.title }).from(reports).innerJoin(ballots, eq(ballots.id, reports.ballotId)).leftJoin(nominees, eq(nominees.id, reports.nomineeId)).where(and(eq(reports.status, "open"), ballotId ? eq(reports.ballotId, ballotId) : undefined)).orderBy(reports.createdAt));
export const closeReport = (actor: Actor, reportId: string) => withWorkspace(actor.workspaceId, (tx) => tx.update(reports).set({ status: "closed" }).where(eq(reports.id, id.parse(reportId))));
