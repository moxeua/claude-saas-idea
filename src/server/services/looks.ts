import "server-only";
import { and, count, desc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { FIRST_SAMPLE, readLook, type Finding2 } from "@/integrity/second-look";
import { withWorkspace, type Tx } from "../db/client";
import { ballots, categories, publications, rises, voters } from "../db/schema";
import type { Vault } from "../crypto";
import { sendStored, storeMails } from "../email/send";
import { Problem } from "../errors";
import { track } from "../events";
import { hold, onlyWhile, vaultOf, type Ballot } from "./public";
import { addLine } from "./record";
import type { CountResult, Tally } from "./result";
import { standing } from "./standing";
import { listOf, lookLink } from "./voting";
import type { Actor } from "./workspaces";

/**
 * Second looks: some voters get one mail, "Did you vote?". There are two occasions. A sudden rise that decides a place, and the first place of
 * every category, because votes that were bought slowly make no rise. Staff see the category and what came back, never the name behind it.
 */
const DAY = 86_400_000;
export const LOOK_DAYS = 2;
type Kind = "rise" | "first";
type LookRow = typeof rises.$inferSelect;
export interface Look { asked: number; yes: number; othersAsked: number; othersYes: number; says: Finding2; waiting: boolean }
/** What came back, in whole percent. Without how many were asked: that would be the number of votes the name has. */
export interface Answers { says: Finding2; waiting: boolean; yes: number | null; othersYes: number | null }
export interface LookView {
  id: string;
  category: string;
  askedAt: Date | null;
  /** The moment from which its votes can be set aside, while that is still ahead. */
  settleFrom: Date | null;
  outcome: "left" | "aside" | null;
  /** The answers, as they stood when the time to answer was over. */
  look: Answers | null;
  /** A first place whose voters answered far less often, and so far only a sample of the category was asked. */
  more: boolean;
  /** Only once the count is finished. Whoever knows that a business wrote to its customers on Tuesday at ten knows from the hour of a rise whose it is. */
  detail: { place: number; from: Date; to: Date; votes: number; usual: number; look: Look | null } | null;
}
const inPercent = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b));
const said = (l: Look): Answers => (l.waiting || l.says === "too_early" ? { says: l.says, waiting: l.waiting, yes: null, othersYes: null } : { says: l.says, waiting: false, yes: inPercent(l.yes, l.asked), othersYes: inPercent(l.othersYes, l.othersAsked) });

/** What was found, by category. The name behind one stays sealed until the count is finished, and so does everything that points at it. */
export async function listLooks(actor: Actor, ballotId: string, kind: Kind): Promise<LookView[]> {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const [b] = await tx.select({ practiceOf: ballots.practiceOf, finishedAt: ballots.finishedAt }).from(ballots).where(eq(ballots.id, ballotId));
    const practice = Boolean(b?.practiceOf);
    const rows = await tx.select({ r: rises, category: categories.name }).from(rises).innerJoin(categories, eq(categories.id, rises.categoryId)).where(and(eq(rises.ballotId, ballotId), eq(rises.kind, kind))).orderBy(categories.position, rises.askedAt, rises.id);
    const out: LookView[] = [];
    for (const { r, category } of rows) {
      const look = await lookOf(tx, r, practice);
      out.push({
        id: r.id, category, askedAt: r.askedAt, settleFrom: ripeAt(r) > Date.now() ? new Date(ripeAt(r)) : null, outcome: r.outcome,
        look: look && said(look), more: look?.says === "fewer" && restOf(r) > 0,
        detail: b?.finishedAt ? { place: r.place, from: r.fromAt, to: r.toAt, votes: r.votes, usual: r.usual, look } : null,
      });
    }
    return out;
  });
}
const ripeAt = (r: LookRow) => (r.askedAt ? r.askedAt.getTime() + LOOK_DAYS * DAY : 0);
const restOf = (r: LookRow) => (r.kind === "first" ? Math.max(0, r.votes - r.voterIds.length) : 0);

/**
 * What came back. While answers can still come, the numbers stay hidden: staff who had voted for every name themselves could answer their own
 * mails one by one and see which one moves the number of the first place. Everybody has two days from the mail they got. Later answers do not
 * change what is shown, also not when the rest of a category is asked after its sample.
 */
export async function lookOf(tx: Tx, r: LookRow, practice: boolean): Promise<Look | null> {
  if (!r.askedAt) return null;
  const waiting = !practice && ripeAt(r) > Date.now();
  const sums = async (ids: string[]) => {
    if (!ids.length) return { asked: 0, yes: 0 };
    // Somebody whose address was erased cannot be asked. Counted as asked and silent, or erasing bought mailboxes would hide them.
    const [s] = await tx.select({ asked: sql<number>`(count(*) filter (where ${voters.lookAskedAt} is not null or ${voters.email} is null))::int`, yes: sql<number>`(count(*) filter (where ${voters.lookAnswer} and ${practice ? sql`true` : sql`${voters.lookAnsweredAt} <= ${voters.lookAskedAt} + ${LOOK_DAYS} * interval '1 day'`}))::int` }).from(voters).where(among(ids));
    return s!;
  };
  const [a, b] = [await sums(r.voterIds), await sums(r.others ?? [])];
  if (waiting) return { asked: a.asked, yes: 0, othersAsked: b.asked, othersYes: 0, says: "too_early", waiting };
  return { ...a, othersAsked: b.asked, othersYes: b.yes, says: readLook({ asked: a.asked, answered: a.yes, othersAsked: b.asked, othersAnswered: b.yes }), waiting };
}

type Fresh = Pick<typeof voters.$inferSelect, "id" | "email">;
/** One value for the whole list. A placeholder for each of them would end at 65,535 voters. */
const idList = (ids: string[]) => sql`${sql.param(`{${ids.join(",")}}`)}::uuid[]`;
const among = (ids: string[]) => sql`${voters.id} = any(${idList(ids)})`;
/** Marks voters as asked. Somebody who is in two groups is asked once, and the answer counts for both. */
async function mark(tx: Tx, ids: string[]): Promise<Fresh[]> {
  if (!ids.length) return [];
  return tx.update(voters).set({ lookAskedAt: new Date() }).where(and(among(ids), isNull(voters.lookAskedAt), isNotNull(voters.email))).returning({ id: voters.id, email: voters.email });
}

/** Writes the mails in the same transaction that marks the voters as asked. Otherwise a crash in between would make readers look silent who never got a mail. */
async function mail(tx: Tx, vault: Vault, ballot: Ballot, fresh: Fresh[]): Promise<void> {
  if (!fresh.length) return;
  // Invented voters answer at once, honest ones far more often than bought mailboxes. Both rates are guesses, and the page says so.
  if (ballot.practiceOf) {
    await tx.update(voters).set({ lookAnsweredAt: new Date(), lookAnswer: true }).where(and(among(fresh.map((v) => v.id)), sql`('x' || substr(md5(${voters.id}::text), 1, 6))::bit(24)::int % 100 < case when ${voters.invented} in ('tablet', 'farm', 'patient', 'slow') then 5 else 40 end`));
    return;
  }
  const [p] = await tx.select({ name: publications.name, replyTo: publications.replyTo }).from(publications).where(eq(publications.id, ballot.publicationId));
  await storeMails(tx, "look", fresh.map((v) => ({ to: vault.openJson<string>(v.email!, `voter:${ballot.id}`), data: { title: ballot.title, paper: p!.name, link: lookLink(v.id) }, options: { workspaceId: ballot.workspaceId, sender: p!.name, replyTo: p!.replyTo ?? undefined, dedupeKey: `look:${v.id}` } })));
}
const WHEN = "Voters can be asked after voting has closed and before the count is finished.";

/** More than this many others of one category are not asked. They are drawn by lot. */
const OTHERS_MOST = 5_000;
/**
 * Everybody else who voted in a category. All voters of the name in question have to be asked, or their silence means nothing. If only some of
 * the others got a mail with them, staff with a mailbox of their own on every name would see from their own post whose turn it was.
 */
async function othersIn(tx: Tx, r: LookRow, mine: string[]): Promise<string[]> {
  return listOf<{ id: string }>(await tx.execute(sql`
    select v.id from picks p join voters v on v.id = p.voter_id
    where p.category_id = ${r.categoryId} and v.phase = 'vote' and v.status <> 'aside' and v.email is not null and not (v.id = any(${idList(mine)}))
    group by v.id order by md5(v.id::text || ${r.ballotId}::text) limit ${OTHERS_MOST}`)).map((x) => x.id);
}

/** One mail to everybody who voted in the category of a rise. */
export async function askSecondLook(actor: Actor, ballot: Ballot, riseId: string): Promise<{ asked: number }> {
  const vault = await vaultOf(actor.workspaceId);
  const work = await withWorkspace(actor.workspaceId, async (tx) => {
    onlyWhile(await hold(tx, ballot), ["settle"], WHEN);
    const r = await rowFor(tx, ballot, riseId);
    if (r.askedAt) throw new Problem("These voters were already asked.", "conflict");
    const others = await othersIn(tx, r, r.voterIds);
    const fresh = await mark(tx, [...r.voterIds, ...others]);
    await mail(tx, vault, ballot, fresh);
    await tx.update(rises).set({ askedAt: new Date(), others }).where(eq(rises.id, r.id));
    await addLine(tx, ballot, "The publisher", "looked", { asked: r.voterIds.length + others.length });
    return { asked: r.voterIds.length + others.length };
  });
  sendStored();
  await track("second_look", actor, { asked: work.asked });
  return work;
}
async function rowFor(tx: Tx, ballot: Ballot, id: string): Promise<LookRow> {
  const [r] = await tx.select().from(rises).where(and(eq(rises.id, z.uuid().parse(id)), eq(rises.ballotId, ballot.id))).for("update");
  if (!r) throw new Problem("This does not exist any more. Load the page again.", "not_found");
  return r;
}

/** Everybody whose vote stands now, also those whose address was erased. */
const stands = sql`v.phase = 'vote' and coalesce(case v.decision when 'keep' then 'counted' else v.decision end, v.status) = 'counted'`;

/**
 * The voters of every first place, and others from the same category, get the same question. Readers are taken in one fixed order for the whole
 * ballot, until enough voters of the first place are among them. So the same readers come up in many categories, far fewer mails are needed,
 * and in a category everybody has the same chance to be asked: who got a mail says nothing about who is first. Only for `only`, if given.
 */
async function askFirsts(tx: Tx, ballot: Ballot, only?: string): Promise<{ fresh: Fresh[]; places: number }> {
  const { tally } = await standing(tx, ballot);
  const known = new Set((await tx.select({ n: rises.nomineeId }).from(rises).where(and(eq(rises.ballotId, ballot.id), eq(rises.kind, "first")))).map((r) => r.n));
  const firsts = tally.categories.filter((c) => !only || c.id === only).flatMap((c) => c.winners.filter((w) => w.place === 1 && w.votes > 0 && !known.has(w.nomineeId)).map((w) => ({ category: c.id, nominee: w.nomineeId })));
  if (!firsts.length) return { fresh: [], places: 0 };
  const groups = listOf<{ nominee: string; mine: boolean; all: number; ids: string[] }>(await tx.execute(sql`
    with firsts (category, nominee) as (values ${sql.join(firsts.map((f) => sql`(${f.category}::uuid, ${f.nominee}::uuid)`), sql`, `)}),
    people as (select f.nominee, p.voter_id, bool_or(p.nominee_id = f.nominee) as mine from firsts f join picks p on p.category_id = f.category join voters v on v.id = p.voter_id where p.ballot_id = ${ballot.id} and ${stands} group by 1, 2),
    ranked as (select *, count(*) filter (where mine) over (partition by nominee order by md5(voter_id::text || ${ballot.id}::text) rows between unbounded preceding and 1 preceding) as before, count(*) over (partition by nominee, mine) as amount from people)
    select nominee, mine, max(amount)::int as all, to_json(array_agg(voter_id)) as ids from ranked where before < ${FIRST_SAMPLE} group by 1, 2`));
  const now = new Date();
  const rows = firsts.flatMap((f) => {
    const [own, others] = [groups.find((g) => g.nominee === f.nominee && g.mine), groups.find((g) => g.nominee === f.nominee && !g.mine)];
    return own ? [{ workspaceId: ballot.workspaceId, ballotId: ballot.id, kind: "first" as const, categoryId: f.category, nomineeId: f.nominee, fromAt: ballot.voteFrom ?? now, toAt: ballot.voteUntil ?? now, votes: own.all, usual: 0, place: 1, voterIds: own.ids, others: others?.ids ?? [], askedAt: now }] : [];
  });
  for (let i = 0; i < rows.length; i += 100) await tx.insert(rises).values(rows.slice(i, i + 100));
  const ids = [...new Set(rows.flatMap((r) => [...r.voterIds, ...r.others]))];
  const fresh = await mark(tx, ids);
  // Everybody was asked before, for another name. Then there is nothing to wait for that is not already running.
  if (!fresh.length) await tx.update(rises).set({ askedAt: sql`(select max(${voters.lookAskedAt}) from voters where ${among(ids)})` }).where(and(eq(rises.ballotId, ballot.id), eq(rises.kind, "first"), inArray(rises.nomineeId, firsts.map((f) => f.nominee)), isNull(rises.outcome)));
  return { fresh, places: rows.length };
}
export async function askFirstPlaces(actor: Actor, ballot: Ballot): Promise<{ places: number; asked: number }> {
  const vault = await vaultOf(actor.workspaceId);
  const work = await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    onlyWhile(now, ["settle"], WHEN);
    if (!now.closedAt) throw new Problem("The last checks are still running. Try again in a minute.", "conflict");
    // Once only. A second press would tell from the number of new first places what the last decision changed.
    const [before] = await tx.select({ n: count() }).from(rises).where(and(eq(rises.ballotId, ballot.id), eq(rises.kind, "first")));
    if (before!.n) throw new Problem("The voters of the first places were already asked.", "conflict");
    const done = await askFirsts(tx, now);
    if (!done.places) throw new Problem("No category has a first place yet.", "conflict");
    await mail(tx, vault, ballot, done.fresh);
    await addLine(tx, ballot, "The publisher", "firsts_looked", { places: done.places, asked: done.fresh.length });
    return done;
  });
  sendStored();
  await track("second_look", actor, { asked: work.fresh.length, places: work.places });
  return { places: work.places, asked: work.fresh.length };
}
/** The sample answered far less often: now everybody in that category is asked, before anything is set aside. */
export async function askRest(actor: Actor, ballot: Ballot, id: string): Promise<number> {
  const vault = await vaultOf(actor.workspaceId);
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    onlyWhile(await hold(tx, ballot), ["settle"], WHEN);
    const r = await rowFor(tx, ballot, id);
    if (!restOf(r) || r.outcome) throw new Problem("All of them were already asked.", "conflict");
    ripe(ballot, r, await lookOf(tx, r, Boolean(ballot.practiceOf)));
    const all = listOf<{ id: string }>(await tx.execute(sql`select distinct p.voter_id as id from picks p join voters v on v.id = p.voter_id where p.nominee_id = ${r.nomineeId} and ${stands}`)).map((x) => x.id);
    const ids = [...new Set([...r.voterIds, ...all])];
    const others = [...new Set([...(r.others ?? []), ...(await othersIn(tx, r, ids))])];
    const fresh = await mark(tx, [...ids, ...others]);
    await mail(tx, vault, ballot, fresh);
    await tx.update(rises).set({ voterIds: ids, others, votes: ids.length, askedAt: new Date() }).where(eq(rises.id, r.id));
    await addLine(tx, ballot, "The publisher", "rest_looked", { asked: ids.length + others.length - r.voterIds.length - (r.others ?? []).length });
    return fresh.length;
  });
  sendStored();
  return n;
}
/** Real readers need time to answer, and only a clear difference is a reason. */
function ripe(ballot: Ballot, r: LookRow, look: Look | null): void {
  if (!r.askedAt || !look) throw new Problem("Ask for a second look first. A rise alone is no proof.", "conflict");
  if (!ballot.practiceOf && ripeAt(r) > Date.now()) throw new Problem("Wait two days after asking, so that real readers have had time to answer.", "conflict");
  if (look.says !== "fewer") throw new Problem(look.says === "same" ? "These voters confirmed about as often as the others, so there is no reason to set them aside." : "Too few people answered to tell the two groups apart, so these votes cannot be set aside for it.", "conflict");
}

/**
 * What to do with the votes behind a look: leave them, or set aside those who did not say "yes, that was me". The second is only possible when
 * the answers say so: two days have passed, and these voters confirmed clearly less often than the others who were asked.
 */
export async function settleLook(actor: Actor, ballot: Ballot, id: string, outcome: "left" | "aside"): Promise<number> {
  const vault = await vaultOf(actor.workspaceId);
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    onlyWhile(await hold(tx, ballot), ["settle"], "The count is finished, so this cannot be changed any more.");
    const r = await rowFor(tx, ballot, id);
    if (r.outcome) throw new Problem("This was already decided.", "conflict");
    if (outcome === "left") {
      await tx.update(rises).set({ outcome }).where(eq(rises.id, r.id));
      await addLine(tx, ballot, "The publisher", r.kind === "rise" ? "rise_left" : "first_left", {});
      return 0;
    }
    ripe(ballot, r, await lookOf(tx, r, Boolean(ballot.practiceOf)));
    if (restOf(r)) throw new Problem("Ask the rest of these voters first. So far only a sample got the mail.", "conflict");
    const rows = await tx.update(voters).set({ decision: "aside", decidedReason: "no_answer" }).where(and(among(r.voterIds), or(eq(voters.decision, "keep"), and(isNull(voters.decision), ne(voters.status, "aside"))), or(isNull(voters.lookAnswer), eq(voters.lookAnswer, false)))).returning({ id: voters.id });
    await tx.update(rises).set({ outcome }).where(eq(rises.id, r.id));
    await addLine(tx, ballot, "The publisher", r.kind === "rise" ? "rise_aside" : "first_aside", { voters: rows.length, reason: "no_answer" });
    // Another name may come first here now. If first places were asked about, so is this one.
    const [asked] = await tx.select({ n: count() }).from(rises).where(and(eq(rises.ballotId, ballot.id), eq(rises.kind, "first")));
    const next = asked!.n ? await askFirsts(tx, ballot, r.categoryId) : null;
    if (next?.places) {
      await mail(tx, vault, ballot, next.fresh);
      await addLine(tx, ballot, "The calendar", "firsts_looked", { places: next.places, asked: next.fresh.length });
    }
    return rows.length;
  });
  sendStored();
  return n;
}

/** What the looks said, for the count page. Without the category, because that would point at one name. */
export async function looksFor(tx: Tx, { id: ballotId, practiceOf }: Pick<Ballot, "id" | "practiceOf">, winners: Tally["categories"]): Promise<Pick<CountResult, "rises" | "firsts">> {
  const rows = await tx.select().from(rises).where(eq(rises.ballotId, ballotId)).orderBy(rises.place, desc(rises.votes));
  const practice = Boolean(practiceOf);
  const found = rows.filter((r) => r.kind === "rise");
  const looks: CountResult["rises"]["looks"] = [];
  for (const r of found) {
    const look = await lookOf(tx, r, practice);
    if (look) looks.push({ asked: look.asked, yes: look.yes, othersAsked: look.othersAsked, othersYes: look.othersYes, aside: r.outcome === "aside", ...(look.waiting && { early: true }) });
  }
  const last = new Set(winners.flatMap((c) => c.winners.filter((w) => w.place === 1).map((w) => w.nomineeId)));
  const firsts: CountResult["firsts"] = { places: last.size, asked: 0, same: 0, fewer: 0, unclear: 0, early: 0, aside: 0, voters: { asked: 0, yes: 0, othersAsked: 0, othersYes: 0 } };
  for (const r of rows.filter((x) => x.kind === "first")) {
    if (r.outcome === "aside") firsts.aside++;
    if (!last.has(r.nomineeId)) continue;
    const look = (await lookOf(tx, r, practice))!;
    firsts.asked++;
    if (look.waiting) { firsts.early!++; continue; }
    firsts[look.says === "too_early" ? "unclear" : look.says]++;
    firsts.voters.asked += look.asked;
    firsts.voters.yes += look.yes;
    firsts.voters.othersAsked += look.othersAsked;
    firsts.voters.othersYes += look.othersYes;
  }
  return { rises: { deciding: found.length, looked: found.filter((r) => r.askedAt).length, aside: found.filter((r) => r.outcome === "aside").length, looks }, firsts };
}
