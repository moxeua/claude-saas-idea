import "server-only";
import { and, count, desc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { ASIDE_REASONS, KEEP_REASONS, type AsideReason, type KeepReason } from "@/lib/ballot";
import { nameKey } from "@/lib/names";
import { judge } from "@/integrity/judge";
import { findRises } from "@/integrity/rises";
import { readLook } from "@/integrity/second-look";
import type { Finding, Trace } from "@/integrity/types";
import { withWorkspace, type Tx } from "../db/client";
import { advertisers, ballots, categories, nominees, orders, paperVotes, picks, publications, rises, voters } from "../db/schema";
import { sendMany } from "../email/send";
import { Problem } from "../errors";
import { track } from "../events";
import { veiled } from "@/lib/mailbox";
import { forget, phaseNow, vaultOf, type Ballot } from "./public";
import { addLine } from "./record";
import { finalStatus, tally, type CountResult, type Row } from "./result";
import { listOf, lookLink } from "./voting";
import type { Actor } from "./workspaces";

type Loaded = { trace: Trace; days: Map<string, { at: number; picks: Record<string, string> }> };

/** All confirmed voters of a ballot with what they chose, in the form the checks need. */
async function loadTraces(tx: Tx, ballotId: string): Promise<Loaded[]> {
  const people = await tx.select({ id: voters.id, trace: voters.trace, code: voters.emailCode, at: voters.createdAt }).from(voters).where(and(eq(voters.ballotId, ballotId), eq(voters.phase, "vote")));
  const map = new Map<string, Loaded>();
  for (const p of people) {
    if (!p.trace) continue;
    map.set(p.id, { trace: { ...p.trace, id: p.id, confirmed: p.at.getTime(), mail: { ...p.trace.mail, box: p.code ?? p.id }, picks: {} }, days: new Map() });
  }
  // Votes for names that were taken off say nothing about the names that are left.
  const chosen = await tx.select({ v: picks.voterId, c: picks.categoryId, n: picks.nomineeId, day: picks.day, at: picks.createdAt }).from(picks).innerJoin(nominees, eq(nominees.id, picks.nomineeId)).where(and(eq(picks.ballotId, ballotId), eq(nominees.status, "approved"))).orderBy(picks.day);
  for (const x of chosen) {
    const p = map.get(x.v);
    if (!p) continue;
    p.trace.picks[x.c] = x.n;
    const day = p.days.get(x.day) ?? { at: x.at.getTime(), picks: {} };
    day.picks[x.c] = x.n;
    p.days.set(x.day, day);
  }
  return [...map.values()];
}

/** Looks at every voter again, compared with everybody else so far. */
export async function judgeBallot(ballot: Ballot, now = new Date()): Promise<{ voters: number; changed: number }> {
  return withWorkspace(ballot.workspaceId, async (tx) => {
    const [p] = await tx.select().from(publications).where(eq(publications.id, ballot.publicationId));
    const loaded = await loadTraces(tx, ballot.id);
    const verdicts = judge(loaded.map((l) => l.trace), { country: p!.country, region: p!.region, zone: p!.timezone });
    const before = new Map((await tx.select({ id: voters.id, status: voters.status, reasons: voters.reasons }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), or(ne(voters.status, "counted"), sql`${voters.reasons} <> '[]'`)))).map((v) => [v.id, v]));
    const slim = (f: Finding[]): Finding[] => f.map((x) => ({ reason: x.reason, points: Math.round(x.points) }));
    const changed = verdicts.filter((v) => { const old = before.get(v.id); return (old?.status ?? "counted") !== v.status || JSON.stringify(old?.reasons ?? []) !== JSON.stringify(slim(v.findings)); });
    for (let i = 0; i < changed.length; i += 500) {
      const rows = changed.slice(i, i + 500).map((v) => sql`(${v.id}::uuid, ${v.status}::text, ${JSON.stringify(slim(v.findings))}::jsonb)`);
      await tx.execute(sql`update voters set status = x.status, reasons = x.reasons from (values ${sql.join(rows, sql`, `)}) as x(id, status, reasons) where voters.id = x.id`);
    }
    await tx.update(ballots).set({ judgedAt: now }).where(eq(ballots.id, ballot.id));
    return { voters: loaded.length, changed: changed.length };
  });
}

/** Done once, when voting has closed: a last look at everybody, then the rises that decide a place. */
export async function closeVoting(ballot: Ballot, now = new Date()): Promise<boolean> {
  if (ballot.closedAt || !ballot.voteUntil || now < ballot.voteUntil) return false;
  await judgeBallot(ballot, now);
  return withWorkspace(ballot.workspaceId, async (tx) => {
    const [first] = await tx.update(ballots).set({ closedAt: now }).where(and(eq(ballots.id, ballot.id), isNull(ballots.closedAt))).returning({ id: ballots.id });
    if (!first) return false;
    const status = new Map((await tx.select({ id: voters.id, status: voters.status }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote")))).map((v) => [v.id, v.status]));
    const loaded = await loadTraces(tx, ballot.id);
    // With daily voting each day counts, so each day is a vote of its own here.
    const moments = loaded.flatMap((l) => [...l.days.values()].map((d) => ({ ...l.trace, confirmed: d.at, picks: d.picks })));
    const found = findRises(moments, (id) => status.get(id) !== "aside").filter((r) => r.decides <= ballot.rules.places);
    if (found.length) await tx.insert(rises).values(found.slice(0, 200).map((r) => ({ workspaceId: ballot.workspaceId, ballotId: ballot.id, categoryId: r.category, nomineeId: r.nominee, fromAt: new Date(r.from), toAt: new Date(r.to), votes: r.votes, usual: r.usual, place: r.decides, voterIds: [...new Set(r.voters)] })));
    const [n] = await tx.select({ n: count() }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote")));
    await addLine(tx, ballot, "The calendar", "closed", { voters: n!.n }, now);
    return true;
  });
}

// ---- Settling: staff decide without seeing who is ahead ----

const onlyWhile = (ballot: Ballot, ok: string[], text: string) => { if (!ok.includes(phaseNow(ballot))) throw new Problem(text, "conflict"); };

export interface VoterRow {
  id: string;
  /** Veiled, so that staff judge the behaviour and not the person. */
  who: string;
  at: Date;
  status: "counted" | "check" | "aside";
  decision: "keep" | "aside" | null;
  decidedReason: string | null;
  reasons: string[];
  country: string | null;
  region: string | null;
  sameDevice: number;
  sameNetwork: number;
  invented: string | null;
}
/** What staff may see about voters. There is no way to get from here to what somebody chose. */
export async function listVoters(actor: Actor, ballotId: string, filter: { show: "check" | "aside" | "counted" | "decided" | "all"; page: number }): Promise<{ rows: VoterRow[]; total: number }> {
  const vault = await vaultOf(actor.workspaceId);
  return withWorkspace(actor.workspaceId, async (tx) => {
    const shown = filter.show === "decided" ? isNotNull(voters.decision) : filter.show === "all" ? undefined : and(eq(voters.status, filter.show), isNull(voters.decision));
    const where = and(eq(voters.ballotId, ballotId), eq(voters.phase, "vote"), shown);
    const [n] = await tx.select({ n: count() }).from(voters).where(where);
    const rows = await tx.select().from(voters).where(where).orderBy(desc(voters.createdAt), voters.id).limit(50).offset(filter.page * 50);
    const shared = async (path: "device" | "net", field: "id" | "address") => {
      const codes = [...new Set(rows.map((r) => (r.trace ? (path === "device" ? r.trace.device.id : r.trace.net.address) : null)).filter((c) => c !== null))];
      if (!codes.length) return new Map<string, number>();
      const key = sql<string>`${voters.trace} -> ${sql.raw(`'${path}'`)} ->> ${sql.raw(`'${field}'`)}`;
      return new Map((await tx.select({ key, n: count() }).from(voters).where(and(eq(voters.ballotId, ballotId), eq(voters.phase, "vote"), inArray(key, codes))).groupBy(sql`1`)).map((x) => [x.key, x.n]));
    };
    const [devices, networks] = [await shared("device", "id"), await shared("net", "address")];
    return {
      total: n!.n,
      rows: rows.map((r) => ({
        id: r.id, at: r.createdAt, status: r.status, decision: r.decision, decidedReason: r.decidedReason, country: r.country, region: r.region, invented: r.invented,
        who: r.email ? veiled(vault.openJson<string>(r.email, `voter:${ballotId}`)) : "erased",
        reasons: r.reasons.map((f) => f.reason),
        sameDevice: r.trace ? (devices.get(r.trace.device.id) ?? 1) : 1,
        sameNetwork: r.trace ? (networks.get(r.trace.net.address) ?? 1) : 1,
      })),
    };
  });
}

/** Keeps or sets aside voters, with a reason from the list. Undone by deciding again. */
export async function decide(actor: Actor, ballot: Ballot, ids: string[], decision: "keep" | "aside" | "undo", reason: string): Promise<number> {
  onlyWhile(ballot, ["vote", "settle"], "The count is finished, so voters cannot be changed any more.");
  if (decision !== "undo" && !Object.hasOwn(decision === "keep" ? KEEP_REASONS : ASIDE_REASONS, reason)) throw new Problem("Choose a reason from the list.");
  const list = z.array(z.uuid()).min(1, "Choose at least one voter.").max(500).parse(ids);
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    const rows = await tx.update(voters).set(decision === "undo" ? { decision: null, decidedReason: null } : { decision, decidedReason: reason as KeepReason | AsideReason }).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), inArray(voters.id, list))).returning({ id: voters.id });
    if (rows.length) await addLine(tx, ballot, "The publisher", decision === "keep" ? "kept" : decision === "aside" ? "set_aside" : "undone", { voters: rows.length, ...(decision === "undo" ? {} : { reason }) });
    return rows.length;
  });
  forget(ballot.id);
  return n;
}

/** Decides every voter that is still held, at once. */
export async function decideHeld(actor: Actor, ballot: Ballot, decision: "keep" | "aside", reason: string): Promise<number> {
  let all = 0;
  for (;;) {
    const ids = await withWorkspace(actor.workspaceId, (tx) => tx.select({ id: voters.id }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), eq(voters.status, "check"), isNull(voters.decision))).limit(500));
    if (!ids.length) return all;
    all += await decide(actor, ballot, ids.map((r) => r.id), decision, reason);
  }
}

export interface RiseView {
  id: string;
  category: string;
  place: number;
  from: Date;
  to: Date;
  votes: number;
  usual: number;
  askedAt: Date | null;
  outcome: "left" | "aside" | null;
  look: { asked: number; yes: number; no: number; othersAsked: number; othersYes: number; says: "same" | "fewer" | "too_early" } | null;
}
/** The rises, by category and place. The name behind one stays sealed until the count is finished. */
export async function listRises(actor: Actor, ballotId: string): Promise<RiseView[]> {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const rows = await tx.select({ r: rises, category: categories.name }).from(rises).innerJoin(categories, eq(categories.id, rises.categoryId)).where(eq(rises.ballotId, ballotId)).orderBy(rises.place, desc(rises.votes));
    const out: RiseView[] = [];
    for (const { r, category } of rows) out.push({ id: r.id, category, place: r.place, from: r.fromAt, to: r.toAt, votes: r.votes, usual: r.usual, askedAt: r.askedAt, outcome: r.outcome, look: r.askedAt ? await lookOf(tx, r) : null });
    return out;
  });
}
async function lookOf(tx: Tx, r: typeof rises.$inferSelect): Promise<RiseView["look"]> {
  const sums = async (ids: string[]) => {
    if (!ids.length) return { asked: 0, yes: 0, no: 0 };
    const [s] = await tx.select({ asked: sql<number>`count(${voters.lookAskedAt})::int`, yes: sql<number>`count(*) filter (where ${voters.lookAnswer})::int`, no: sql<number>`count(*) filter (where ${voters.lookAnswer} = false)::int` }).from(voters).where(inArray(voters.id, ids));
    return s!;
  };
  const [a, b] = [await sums(r.voterIds), await sums(r.others ?? [])];
  return { ...a, othersAsked: b.asked, othersYes: b.yes, says: readLook({ asked: a.asked, answered: a.yes, othersAsked: b.asked, othersAnswered: b.yes }) };
}

/** One mail to the voters behind a rise and to as many others from the same category. Nobody gets a second one. */
export async function askSecondLook(actor: Actor, ballot: Ballot, riseId: string): Promise<{ asked: number; others: number }> {
  onlyWhile(ballot, ["settle"], "A second look is possible after voting has closed and before the count is finished.");
  const vault = await vaultOf(actor.workspaceId);
  const work = await withWorkspace(actor.workspaceId, async (tx) => {
    const [r] = await tx.select().from(rises).where(and(eq(rises.id, z.uuid().parse(riseId)), eq(rises.ballotId, ballot.id))).for("update");
    if (!r) throw new Problem("This rise does not exist.", "not_found");
    if (r.askedAt) throw new Problem("These voters were already asked.", "conflict");
    const [p] = await tx.select({ name: publications.name, replyTo: publications.replyTo }).from(publications).where(eq(publications.id, ballot.publicationId));
    const others = await tx.selectDistinct({ id: voters.id, sort: sql`md5(${voters.id}::text || ${r.id})` }).from(picks).innerJoin(voters, eq(voters.id, picks.voterId)).where(and(eq(picks.categoryId, r.categoryId), ne(picks.nomineeId, r.nomineeId), eq(voters.phase, "vote"), ne(voters.status, "aside"), isNotNull(voters.email), sql`not (${voters.id} = any(${sql.param(`{${r.voterIds.join(",")}}`)}::uuid[]))`)).orderBy(sql`2`).limit(r.voterIds.length);
    const ids = [...r.voterIds, ...others.map((o) => o.id)];
    // Somebody who is in two rises is asked once, and the answer counts for both.
    const fresh = await tx.update(voters).set({ lookAskedAt: new Date() }).where(and(inArray(voters.id, ids), isNull(voters.lookAskedAt), isNotNull(voters.email))).returning({ id: voters.id, email: voters.email });
    await tx.update(rises).set({ askedAt: new Date(), others: others.map((o) => o.id) }).where(eq(rises.id, r.id));
    await addLine(tx, ballot, "The publisher", "looked", { asked: r.voterIds.length, others: others.length });
    return { fresh, paper: p!, asked: r.voterIds.length, others: others.length };
  });
  // Invented voters answer at once, honest ones far more often than bought mailboxes. Both rates are guesses, and the page says so.
  if (ballot.practiceOf) await withWorkspace(actor.workspaceId, (tx) => tx.update(voters).set({ lookAnsweredAt: new Date(), lookAnswer: true }).where(and(inArray(voters.id, work.fresh.map((v) => v.id)), sql`('x' || substr(md5(${voters.id}::text), 1, 6))::bit(24)::int % 100 < case when ${voters.invented} in ('tablet', 'farm', 'patient') then 5 else 40 end`)));
  else await sendMany("look", work.fresh.map((v) => ({ to: vault.openJson<string>(v.email!, `voter:${ballot.id}`), data: { title: ballot.title, paper: work.paper.name, link: lookLink(v.id) }, options: { workspaceId: ballot.workspaceId, sender: work.paper.name, replyTo: work.paper.replyTo ?? undefined, dedupeKey: `look:${v.id}` } })));
  await track("second_look", actor, { asked: work.asked });
  return { asked: work.asked, others: work.others };
}

/** What to do with a rise: leave it, or set aside those in it who did not say "yes, that was me". */
export async function settleRise(actor: Actor, ballot: Ballot, riseId: string, outcome: "left" | "aside"): Promise<number> {
  onlyWhile(ballot, ["settle"], "The count is finished, so this cannot be changed any more.");
  return withWorkspace(actor.workspaceId, async (tx) => {
    const [r] = await tx.select().from(rises).where(and(eq(rises.id, z.uuid().parse(riseId)), eq(rises.ballotId, ballot.id))).for("update");
    if (!r) throw new Problem("This rise does not exist.", "not_found");
    if (r.outcome) throw new Problem("This rise was already decided.", "conflict");
    if (outcome === "aside" && !r.askedAt) throw new Problem("Ask for a second look first. A rise alone is no proof.", "conflict");
    let n = 0;
    if (outcome === "aside") {
      const rows = await tx.update(voters).set({ decision: "aside", decidedReason: "no_answer" }).where(and(inArray(voters.id, r.voterIds), isNull(voters.decision), ne(voters.status, "aside"), or(isNull(voters.lookAnswer), eq(voters.lookAnswer, false)))).returning({ id: voters.id });
      n = rows.length;
    }
    await tx.update(rises).set({ outcome }).where(eq(rises.id, r.id));
    await addLine(tx, ballot, "The publisher", outcome === "left" ? "rise_left" : "rise_aside", outcome === "left" ? {} : { voters: n, reason: "no_answer" });
    return n;
  });
}

// ---- Paper votes and the advertiser list ----

export async function savePaper(actor: Actor, ballot: Ballot, input: Record<string, number>): Promise<void> {
  onlyWhile(ballot, ["vote", "settle"], phaseNow(ballot) === "counted" || phaseNow(ballot) === "winners" ? "The count is finished, so paper votes cannot be changed any more." : "Paper votes can be typed in once voting is open.");
  if (ballot.rules.paper === "none") throw new Problem("The rules of this ballot do not allow paper votes.", "conflict");
  const list = Object.entries(z.record(z.uuid(), z.number().int("Use whole numbers.").min(0, "Use 0 or more.").max(1_000_000)).parse(input));
  await withWorkspace(actor.workspaceId, async (tx) => {
    const own = new Map((await tx.select({ id: nominees.id, category: nominees.categoryId, name: categories.name }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "approved"), inArray(nominees.id, list.map(([x]) => x).concat("00000000-0000-0000-0000-000000000000"))))).map((n) => [n.id, n]));
    const old = new Map((await tx.select().from(paperVotes).where(eq(paperVotes.ballotId, ballot.id))).map((p) => [p.nomineeId, p.votes]));
    const touched = new Map<string, number>();
    for (const [nomineeId, votes] of list) {
      const n = own.get(nomineeId);
      if (!n || (old.get(nomineeId) ?? 0) === votes) continue;
      if (votes) await tx.insert(paperVotes).values({ workspaceId: actor.workspaceId, ballotId: ballot.id, categoryId: n.category, nomineeId, votes }).onConflictDoUpdate({ target: paperVotes.nomineeId, set: { votes } });
      else await tx.delete(paperVotes).where(eq(paperVotes.nomineeId, nomineeId));
      touched.set(n.name, (touched.get(n.name) ?? 0) + votes - (old.get(nomineeId) ?? 0));
    }
    for (const [category, change] of touched) await addLine(tx, ballot, "The publisher", "paper", { category, change });
  });
}

/** The businesses that advertised in the past year. Only numbers made from it are ever shown. Locks when voting opens. */
export async function saveAdvertisers(actor: Actor, ballot: Ballot, text: string): Promise<number> {
  onlyWhile(ballot, ["draft", "soon", "nominate", "tidy"], "The list is locked since voting opened.");
  const names = [...new Map(text.split(/[\n\r\t;]+/).map((x) => x.trim().slice(0, 120)).filter((x) => nameKey(x).length > 1).map((x) => [nameKey(x), x])).values()];
  if (names.length > 5_000) throw new Problem("Keep the list under 5,000 names.");
  await withWorkspace(actor.workspaceId, async (tx) => {
    if (!names.length) await tx.delete(advertisers).where(eq(advertisers.ballotId, ballot.id));
    else await tx.insert(advertisers).values({ ballotId: ballot.id, workspaceId: actor.workspaceId, names: actor.vault.sealJson(names, `advertisers:${ballot.id}`), entries: names.length }).onConflictDoUpdate({ target: advertisers.ballotId, set: { names: actor.vault.sealJson(names, `advertisers:${ballot.id}`), entries: names.length, updatedAt: new Date() } });
    if (ballot.publishedAt) await addLine(tx, ballot, "The publisher", "advertisers", { names: names.length });
  });
  return names.length;
}

// ---- Finishing ----

/** Totals per name and verdict. Only called to finish a count, or for numbers that say nothing about who is ahead. */
async function rowsOf(tx: Tx, ballotId: string): Promise<Row[]> {
  const result = await tx.execute(sql`
    select n.category_id as category, n.id as nominee, n.name, n.status = 'removed' as removed, coalesce(v.status, 'counted') as status, v.decision, count(v.id)::int as votes
    from nominees n left join picks p on p.nominee_id = n.id left join voters v on v.id = p.voter_id and v.phase = 'vote'
    where n.ballot_id = ${ballotId} and (n.status = 'approved' or (n.status = 'removed' and n.removed_after_opening))
    group by n.id, v.status, v.decision`);
  return listOf<Row>(result);
}

export interface Progress {
  voters: { counted: number; held: number; aside: number; kept: number; setAside: number };
  votes: number;
  /** Votes per category, without names. */
  categories: { id: string; votes: number }[];
}
/** Numbers for the desk while the standings are sealed. */
export async function progress(workspaceId: string, ballotId: string, phase: "nominate" | "vote" = "vote"): Promise<Progress> {
  return withWorkspace(workspaceId, async (tx) => {
    const people = await tx.select({ status: voters.status, decision: voters.decision, n: count() }).from(voters).where(and(eq(voters.ballotId, ballotId), eq(voters.phase, phase))).groupBy(voters.status, voters.decision);
    const per = await tx.select({ id: picks.categoryId, votes: count() }).from(picks).innerJoin(voters, eq(voters.id, picks.voterId)).where(and(eq(picks.ballotId, ballotId), eq(voters.phase, phase))).groupBy(picks.categoryId);
    const sum = (test: (x: (typeof people)[number]) => boolean) => people.filter(test).reduce((s, x) => s + x.n, 0);
    return {
      voters: { counted: sum((x) => finalStatus(x.status, x.decision) === "counted"), held: sum((x) => finalStatus(x.status, x.decision) === "check"), aside: sum((x) => finalStatus(x.status, x.decision) === "aside"), kept: sum((x) => x.decision === "keep"), setAside: sum((x) => x.decision === "aside") },
      votes: per.reduce((s, x) => s + x.votes, 0),
      categories: per,
    };
  });
}

/** The last button. From here on nothing about voters, names or numbers can change, and only now staff see the standings. */
export async function finishCount(actor: Pick<Actor, "workspaceId" | "userId" | "name">, ballot: Ballot, by: "The publisher" | "The calendar" = "The publisher"): Promise<CountResult> {
  onlyWhile(ballot, ["settle"], ballot.finishedAt ? "The count is already finished." : "The count can be finished once voting has closed.");
  if (!ballot.closedAt) throw new Problem("The last checks are still running. Try again in a minute.", "conflict");
  const vault = await vaultOf(actor.workspaceId);
  const result = await withWorkspace(actor.workspaceId, async (tx) => {
    const [mine] = await tx.update(ballots).set({ finishedAt: new Date() }).where(and(eq(ballots.id, ballot.id), isNull(ballots.finishedAt))).returning({ id: ballots.id });
    if (!mine) throw new Problem("The count is already finished.", "conflict");
    const order = (await tx.select({ id: categories.id }).from(categories).where(eq(categories.ballotId, ballot.id)).orderBy(categories.position)).map((c) => c.id);
    const paper = new Map((await tx.select().from(paperVotes).where(eq(paperVotes.ballotId, ballot.id))).map((p) => [p.nomineeId, p.votes]));
    const rows = await rowsOf(tx, ballot.id);
    const t = tally(rows, paper, order, { places: ballot.rules.places, paperCounts: ballot.rules.paper === "counted" });
    const names = new Map(rows.map((r) => [r.nominee, r.name]));

    const people = await tx.select({ status: voters.status, decision: voters.decision, reason: sql<string | null>`(select f ->> 'reason' from jsonb_array_elements(${voters.reasons}) f order by (f ->> 'points')::int desc limit 1)`, n: count() }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"))).groupBy(sql`1, 2, 3`);
    const sums = { counted: 0, held: 0, aside: 0 };
    const staff = { kept: 0, aside: 0, places: t.staffPlaces };
    const reasons: CountResult["reasons"] = {};
    for (const p of people) {
      const final = finalStatus(p.status, p.decision);
      sums[final === "check" ? "held" : final] += p.n;
      if (p.decision === "keep" && p.status !== "counted") staff.kept += p.n;
      if (p.decision === "aside" && p.status !== "aside") staff.aside += p.n;
      if (final === "counted") continue;
      const key = p.decision === "aside" && p.status !== "aside" ? "staff" : (p.reason ?? "other");
      reasons[key] ??= { aside: 0, held: 0 };
      reasons[key][final === "check" ? "held" : "aside"] += p.n;
    }

    const found = await tx.select({ askedAt: rises.askedAt, outcome: rises.outcome }).from(rises).where(eq(rises.ballotId, ballot.id));
    // Money. A business that wins in three categories is one winner here.
    const firsts = t.categories.flatMap((c) => c.winners.filter((w) => w.place === 1).map((w) => ({ id: w.nomineeId, category: c.id, key: nameKey(names.get(w.nomineeId)!) })));
    const paid = await tx.select({ nomineeId: orders.nomineeId, key: nominees.nameKey, sponsor: orders.sponsorName }).from(orders).leftJoin(nominees, eq(nominees.id, orders.nomineeId)).where(and(eq(orders.ballotId, ballot.id), eq(orders.status, "paid")));
    const buyers = new Set(paid.flatMap((p) => [p.key, p.sponsor ? nameKey(p.sponsor) : null]).filter((k) => k !== null));
    const [list] = await tx.select().from(advertisers).where(eq(advertisers.ballotId, ballot.id));
    const listed = list?.names ? new Set(vault.openJson<string[]>(list.names, `advertisers:${ballot.id}`).map(nameKey)) : null;
    const winners = [...new Set(firsts.map((f) => f.key))];
    const paperTotal = [...paper.values()].reduce((s, x) => s + x, 0);

    const summary = { voters: sums, votes: t.votes, staff, rises: found.length, paper: paperTotal };
    const line = await addLine(tx, ballot, by, "finished", { counted: sums.counted, held: sums.held, aside: sums.aside, votes: t.votes.counted, paper: paperTotal });
    const full: CountResult = {
      ...summary,
      reasons,
      heldCategories: t.heldCategories,
      rises: { deciding: found.length, looked: found.filter((r) => r.askedAt).length, aside: found.filter((r) => r.outcome === "aside").length },
      paper: { votes: paperTotal, places: t.paperPlaces },
      categories: t.categories.map((c) => ({ ...c, winners: c.winners.map((w) => ({ ...w, name: names.get(w.nomineeId)! })) })),
      money: { winners: winners.length, bought: winners.filter((k) => buyers.has(k)).length, advertisers: listed ? winners.filter((k) => listed.has(k)).length : null, listed: list?.entries ?? null, people: firsts.length },
      seal: line.mark,
    };
    await tx.update(ballots).set({ result: full }).where(eq(ballots.id, ballot.id));
    return full;
  });
  forget(ballot.id);
  if (!ballot.practiceOf) await track("count_finished", actor, { voters: result.voters.counted });
  return result;
}
