import "server-only";
import { and, count, eq, sql } from "drizzle-orm";
import type { Phase } from "@/lib/ballot";
import { withWorkspace } from "../db/client";
import { advertisers, categories, nominees, picks, voters } from "../db/schema";
import { hold, phaseNow, type Ballot, type PublicBallot } from "./public";
import { brokenAt, readRecord, type RecordLine } from "./record";
import { finalStatus, withoutSmall, type CountResult, type Sums } from "./result";

export interface CountPage {
  phase: Phase;
  /** Everybody who confirmed a mailbox so far. */
  total: { voters: number; votes: number };
  /** After voting has closed. */
  sums: (Sums & { reasons: Record<string, { aside: number; held: number }> }) | null;
  staff: { kept: number; aside: number } | null;
  /** After the winners are public. */
  result: CountResult | null;
  lines: RecordLine[];
  /** Names whose spelling was put right after voting had opened. */
  respelled: { category: string; from: string; to: string }[];
  broken: number | null;
  advertisersListed: number | null;
}

const kept = new Map<string, { until: number; value: Promise<CountPage> }>();
/** Kept for a few seconds, because everybody opens this page at the same moment: when the winners go up. */
export function countPage(b: Pick<PublicBallot, "ballot">): Promise<CountPage> {
  const key = `${b.ballot.id}:${phaseNow(b.ballot)}:${b.ballot.finishedAt?.getTime() ?? 0}`;
  const hit = kept.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  if (kept.size > 300) kept.clear();
  const value = readCount(b.ballot);
  kept.set(key, { until: Date.now() + 5_000, value });
  value.catch(() => kept.delete(key));
  return value;
}

export async function readCount(known: Ballot): Promise<CountPage> {
  return withWorkspace(known.workspaceId, async (tx) => {
    // The ballot of a cached page can be a few seconds old. Next to a newer record it would look tampered with. Held, so that both are from one moment.
    const ballot = await hold(tx, known, "share");
    const phase = phaseNow(ballot);
    const lines = await readRecord(tx, ballot.id);
    const own = and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"));
    const people = await tx.select({ status: voters.status, decision: voters.decision, reason: sql<string | null>`(select f ->> 'reason' from jsonb_array_elements(${voters.reasons}) f order by (f ->> 'points')::int desc limit 1)`, n: count() }).from(voters).where(own).groupBy(sql`1, 2, 3`);
    const [votes] = await tx.select({ n: count() }).from(picks).innerJoin(voters, eq(voters.id, picks.voterId)).where(and(eq(picks.ballotId, ballot.id), eq(voters.phase, "vote")));
    const [list] = await tx.select({ entries: advertisers.entries }).from(advertisers).where(eq(advertisers.ballotId, ballot.id));
    const respelled = await tx.select({ category: categories.name, from: sql<string>`${nominees.openingName}`, to: nominees.name }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "approved"), sql`${nominees.openingName} <> ${nominees.name}`)).orderBy(categories.name, nominees.name);
    const page: CountPage = { phase, total: { voters: people.reduce((s, p) => s + p.n, 0), votes: votes!.n }, sums: null, staff: null, result: null, lines, respelled, broken: brokenAt(ballot.id, lines, ballot.result), advertisersListed: list?.entries ?? null };
    if (phase !== "settle" && phase !== "counted" && phase !== "winners") return page;
    const sums = { counted: 0, held: 0, aside: 0 };
    const reasons: Record<string, { aside: number; held: number }> = {};
    const staff = { kept: 0, aside: 0 };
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
    return { ...page, sums: { ...sums, reasons }, staff, result: phase === "winners" ? forReaders(ballot.result, ballot) : null };
  });
}
/** Leaves out what the rules keep private and what is too small to print. */
function forReaders(r: CountResult | null, ballot: Ballot): CountResult | null {
  if (!r) return null;
  return {
    ...r,
    categories: withoutSmall(r).categories.map((c) => (ballot.rules.showVotes ? c : { ...c, winners: c.winners.map((w) => ({ ...w, votes: -1, paper: -1 })) })),
    money: { ...r.money, bought: ballot.rules.showBought ? r.money.bought : -1, advertisers: ballot.rules.showAdvertisers ? r.money.advertisers : -1, near: ballot.rules.showAdvertisers ? r.money.near : 0 },
  };
}
