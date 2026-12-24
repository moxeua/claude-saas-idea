import "server-only";
import { and, count, desc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { ASIDE_REASONS, KEEP_REASONS, type AsideReason, type KeepReason } from "@/lib/ballot";
import { nameKey } from "@/lib/names";
import { num } from "@/lib/words";
import { judge } from "@/integrity/judge";
import { findRises } from "@/integrity/rises";
import type { Finding, Trace } from "@/integrity/types";
import { withWorkspace, type Tx } from "../db/client";
import { ballots, categories, nominees, orders, paperVotes, picks, publications, rises, shops, voters } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { veiled } from "@/lib/mailbox";
import { forget, hold, onlyWhile, vaultOf, type Ballot } from "./public";
import { advertisersAmong } from "./advertisers";
import { addLine, resultMark } from "./record";
import { finalStatus, type CountResult } from "./result";
import { looksFor } from "./looks";
import { standing } from "./standing";
import type { Actor } from "./workspaces";

type Loaded = { trace: Trace; days: Map<string, { at: number; picks: Record<string, string> }> };

/** All confirmed voters of a ballot with what they chose, in the form the checks need. */
async function loadTraces(tx: Tx, ballotId: string, choices: "with choices" | "without choices"): Promise<Loaded[]> {
  const people = await tx.select({ id: voters.id, trace: voters.trace, code: voters.emailCode, at: voters.createdAt }).from(voters).where(and(eq(voters.ballotId, ballotId), eq(voters.phase, "vote")));
  const map = new Map<string, Loaded>();
  for (const p of people) {
    if (!p.trace) continue;
    map.set(p.id, { trace: { ...p.trace, id: p.id, confirmed: p.at.getTime(), mail: { ...p.trace.mail, box: p.code ?? p.id }, picks: {} }, days: new Map() });
  }
  if (choices === "without choices") return [...map.values()];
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

/**
 * Looks at every voter again. While people vote, the checks see everything but the choices. Half of them compare the voters of one name with
 * all others, and a verdict that depends on how many votes a name has would let staff with a few mailboxes of their own read the standings out
 * of the list of voters. So those run once, when voting has closed.
 */
export async function judgeBallot(ballot: Ballot, now = new Date(), choices: "with choices" | "without choices" = "without choices"): Promise<{ voters: number; changed: number }> {
  return withWorkspace(ballot.workspaceId, async (tx) => {
    const [p] = await tx.select().from(publications).where(eq(publications.id, ballot.publicationId));
    const loaded = await loadTraces(tx, ballot.id, choices);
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
  // Waits for votes that were confirmed in the last second and are still being written. Later ones are refused.
  await withWorkspace(ballot.workspaceId, (tx) => hold(tx, ballot));
  await judgeBallot(ballot, now, "with choices");
  return withWorkspace(ballot.workspaceId, async (tx) => {
    const [first] = await tx.update(ballots).set({ closedAt: now }).where(and(eq(ballots.id, ballot.id), isNull(ballots.closedAt))).returning({ id: ballots.id });
    if (!first) return false;
    const status = new Map((await tx.select({ id: voters.id, status: voters.status }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote")))).map((v) => [v.id, v.status]));
    const loaded = await loadTraces(tx, ballot.id, "with choices");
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

/** Staff can set aside at most this part of the voters the checks counted. */
const BY_HAND = 0.25;
const LOOKED = "These voters were set aside because they did not confirm. The count page tells readers so, and that stays.";
/**
 * Keeps or sets aside voters, with a reason from the list. Undone by deciding again. What a second look settled stays settled.
 * There is an end to what can be set aside by hand. If only one reader were left, the winners would be that reader's ballot.
 */
export async function decide(actor: Actor, ballot: Ballot, ids: string[], decision: "keep" | "aside" | "undo", reason: string): Promise<number> {
  // "Did not confirm" is what came back from the voters. Only settling a second look can say it, and it cannot be taken back.
  if (decision !== "undo" && (reason === "no_answer" || !Object.hasOwn(decision === "keep" ? KEEP_REASONS : ASIDE_REASONS, reason))) throw new Problem("Choose a reason from the list.");
  const list = z.array(z.uuid()).min(1, "Choose at least one voter.").max(500).parse(ids);
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    onlyWhile(await hold(tx, ballot), ["vote", "settle"], "The count is finished, so voters cannot be changed any more.");
    const chosen = and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), inArray(voters.id, list));
    const rows = await tx.update(voters).set(decision === "undo" ? { decision: null, decidedReason: null } : { decision, decidedReason: reason as KeepReason | AsideReason })
      // Keeping somebody who counts anyway changes nothing, and must not read as a decision later.
      .where(and(chosen, sql`${voters.decidedReason} is distinct from 'no_answer'`, decision === "keep" ? or(ne(voters.status, "counted"), isNotNull(voters.decision)) : undefined)).returning({ id: voters.id });
    if (!rows.length && (await tx.select({ id: voters.id }).from(voters).where(and(chosen, eq(voters.decidedReason, "no_answer"))).limit(1)).length) throw new Problem(LOOKED, "conflict");
    if (decision === "aside") {
      const [all] = await tx.select({ counted: count(), gone: sql<number>`count(*) filter (where ${voters.decision} = 'aside' and ${voters.decidedReason} <> 'no_answer')::int` }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), eq(voters.status, "counted")));
      const most = Math.floor(all!.counted * BY_HAND);
      if (all!.gone && !most) throw new Problem("This ballot has too few voters to set any of them aside by hand. The few who are left could be told apart.", "limit");
      if (all!.gone > most) throw new Problem(`Of the ${num(all!.counted)} voters whom no check doubted, you can set aside ${num(most)} by hand, a quarter. Otherwise the few who are left could be told apart. If you know of more, write to us before you finish the count.`, "limit");
    }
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

// ---- Paper votes and the advertiser list ----

const PAPER_FIXED = "The voters of the first places were asked, so the paper votes stay as they are. They helped to decide who comes first, and so who was asked.";
/** Paper votes that count move first places. Changing them after the question went out would show what became of a name of one's choice. */
async function paperFixed(tx: Tx, ballot: Pick<Ballot, "id" | "rules">): Promise<boolean> {
  if (ballot.rules.paper !== "counted") return false;
  const [asked] = await tx.select({ n: count() }).from(rises).where(and(eq(rises.ballotId, ballot.id), eq(rises.kind, "first")));
  return asked!.n > 0;
}

export async function savePaper(actor: Actor, ballot: Ballot, input: Record<string, number>): Promise<void> {
  if (ballot.rules.paper === "none") throw new Problem("The rules of this ballot do not allow paper votes.", "conflict");
  const list = Object.entries(z.record(z.uuid(), z.number().int("Use whole numbers.").min(0, "Use 0 or more.").max(1_000_000, "A name can have up to 1,000,000 paper votes.")).parse(input));
  await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    onlyWhile(now, ["vote", "settle"], now.finishedAt ? "The count is finished, so paper votes cannot be changed any more." : "Paper votes can be typed in once voting is open.");
    if (await paperFixed(tx, now)) throw new Problem(PAPER_FIXED, "conflict");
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

// ---- Finishing ----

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

/** The entries of everybody who bought something on a ballot, by the key of the name. A sponsor is known by its page, not by what it calls itself in the order. */
async function buyersOf(tx: Tx, ballotId: string): Promise<Set<string>> {
  const paid = await tx.select({ entry: nominees.nameKey, shop: shops.name }).from(orders).innerJoin(shops, eq(shops.id, orders.shopId)).leftJoin(nominees, or(eq(nominees.id, orders.nomineeId), eq(nominees.shopId, orders.shopId))).where(and(eq(orders.ballotId, ballotId), eq(orders.status, "paid"), ne(orders.kind, "winner")));
  return new Set(paid.flatMap((p) => [p.entry, nameKey(p.shop)]).filter((k) => k !== null));
}
const firstsOf = (result: Pick<CountResult, "categories">) => new Set(result.categories.flatMap((c) => c.winners.filter((w) => w.place === 1).map((w) => nameKey(w.name))));
/** An order placed while people voted can be paid after the count. The number of winners who bought something follows, and the caller records it. */
export async function recountBought(tx: Tx, ballot: Ballot): Promise<CountResult | null> {
  if (!ballot.result) return null;
  const buyers = await buyersOf(tx, ballot.id);
  const result = { ...ballot.result, money: { ...ballot.result.money, bought: [...firstsOf(ballot.result)].filter((k) => buyers.has(k)).length } };
  await tx.update(ballots).set({ result }).where(eq(ballots.id, ballot.id));
  return result;
}

/** The last button. From here on nothing about voters, names or numbers can change, and only now staff see the standings. */
export async function finishCount(actor: Pick<Actor, "workspaceId" | "userId" | "name">, ballot: Ballot, by: "The publisher" | "The calendar" = "The publisher"): Promise<CountResult> {
  const vault = await vaultOf(actor.workspaceId);
  const result = await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    onlyWhile(now, ["settle"], now.finishedAt ? "The count is already finished." : "The count can be finished once voting has closed.");
    if (!now.closedAt) throw new Problem("The last checks are still running. Try again in a minute.", "conflict");
    await tx.update(ballots).set({ finishedAt: new Date() }).where(eq(ballots.id, ballot.id));
    const { rows, paper, tally: t } = await standing(tx, now);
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

    const winnersOf = t.categories.map((c) => ({ ...c, winners: c.winners.map((w) => ({ ...w, name: names.get(w.nomineeId)! })) }));
    // Money. A business that wins in three categories is one winner here.
    const winners = [...firstsOf({ categories: winnersOf })];
    const firsts = winnersOf.flatMap((c) => c.winners.filter((w) => w.place === 1).map((w) => w.name));
    const buyers = await buyersOf(tx, ballot.id);
    const paperTotal = [...paper.values()].reduce((s, x) => s + x, 0);

    const full: CountResult = {
      voters: sums,
      votes: t.votes,
      staff,
      reasons,
      heldCategories: t.heldCategories,
      ...(await looksFor(tx, now, t.categories)),
      paper: { votes: paperTotal, places: t.paperPlaces },
      categories: winnersOf,
      money: { winners: winners.length, bought: winners.filter((k) => buyers.has(k)).length, ...(await advertisersAmong(tx, vault, ballot.id, firsts)), people: firsts.length },
      seal: "",
    };
    const line = await addLine(tx, ballot, by, "finished", { counted: sums.counted, held: sums.held, aside: sums.aside, votes: t.votes.counted, paper: paperTotal, result: resultMark(full) });
    const sealed = { ...full, seal: line.mark };
    await tx.update(ballots).set({ result: sealed }).where(eq(ballots.id, ballot.id));
    return sealed;
  });
  forget(ballot.id);
  if (!ballot.practiceOf) await track("count_finished", actor, { voters: result.voters.counted });
  return result;
}
