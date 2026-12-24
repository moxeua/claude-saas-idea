import "server-only";
import { and, asc, count, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { phaseOf, PHASE_NAMES, ASIDE_REASONS, KEEP_REASONS, REASON_TEXT } from "@/lib/ballot";
import { CALL_STATES } from "@/lib/calls";
import { dayIn, isoDay } from "@/lib/dates";
import { database, withWorkspace } from "../db/client";
import { auditLog, ballots, categories, emails, groups, memberships, nominees, paperVotes, picks, publications, users, voters, workspaces } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { readMailbox } from "@/lib/mailbox";
import { listCalls } from "./calls";
import type { Ballot } from "./public";
import { listOffers, listOrders, listShops } from "./selling";
import { listNames } from "./names";
import { readRecord } from "./record";
import { finalStatus } from "./result";
import { audit, type Actor } from "./workspaces";

export interface Table {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}
const PLACE = ["", "First", "Second", "Third"];

function mustBeCounted(b: Ballot) {
  if (!b.finishedAt || !b.result) throw new Problem("The standings are sealed until the count is finished.", "conflict");
}
export async function winnersTable(actor: Actor, b: Ballot): Promise<Table> {
  mustBeCounted(b);
  const cats = await withWorkspace(actor.workspaceId, (tx) => tx.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.ballotId, b.id)));
  const name = new Map(cats.map((c) => [c.id, c.name]));
  return { name: `${b.title} winners`, headers: ["Category", "Place", "Name", "Votes", "Paper votes"], rows: b.result!.categories.flatMap((c) => c.winners.map((w) => [name.get(c.id) ?? "", PLACE[w.place]!, w.name, w.votes, w.paper])) };
}
/** Plain text for the page layout: a category, then its places. */
export async function winnersText(actor: Actor, b: Ballot): Promise<string> {
  const t = await winnersTable(actor, b);
  const groups = new Map<string, string[]>();
  for (const [category, place, name] of t.rows as string[][]) groups.set(category!, [...(groups.get(category!) ?? []), `${place}: ${name}`]);
  return [b.title.toUpperCase(), ...[...groups].map(([c, lines]) => [c, ...lines].join("\n"))].join("\n\n") + "\n";
}
export async function namesTable(actor: Actor, b: Ballot): Promise<Table> {
  const all = await listNames(actor.workspaceId, b.id);
  return { name: `${b.title} names`, headers: ["Group", "Category", "Name", "State", "Nominations", "Claimed by the business"], rows: all.flatMap((c) => c.names.map((n) => [c.group, c.name, n.name, n.status, n.nominations, n.shop ? "yes" : ""])) };
}
/** Only readers who ticked the box, with the day and the words they agreed to. The minute stays here: next to the list of voters it would say who is who. */
export async function readersTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.select({ email: voters.email, at: voters.optInAt, text: voters.optInText, zone: publications.timezone }).from(voters).innerJoin(ballots, eq(ballots.id, voters.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(and(eq(voters.ballotId, b.id), isNotNull(voters.optInAt), isNotNull(voters.email))).orderBy(asc(voters.optInAt)));
  const seen = new Set<string>();
  const out = rows.map((r) => [actor.vault.openJson<string>(r.email!, `voter:${b.id}`), dayIn(r.zone, r.at!), r.text ?? ""]).filter(([e]) => !seen.has(e!) && seen.add(e!)).sort((x, y) => (x[0]! < y[0]! ? -1 : 1));
  return { name: `${b.title} newsletter readers`, headers: ["Email", "Agreed at", "Agreed to"], rows: out };
}
export async function shopsTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = await listShops(actor.workspaceId, b.id);
  return { name: `${b.title} businesses`, headers: ["Business", "Contact", "Email", "State", "Categories", "Views", "Clicks", "Bought"], rows: rows.map((s) => [s.name, s.contact, s.email, s.state, s.categories.join(", "), s.views, s.clicks, s.bought / 100]) };
}
export async function ordersTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = await listOrders(actor.workspaceId, b.id);
  return { name: `${b.title} orders`, headers: ["Date", "Business", "Email", "Offer", "Category", "Price", "Currency", "State", "Paid at"], rows: rows.map((o) => [isoDay(o.createdAt), o.shop, o.email, o.offer, o.category ?? "", o.priceCents / 100, o.currency, o.ranOut ? "ran out" : o.status, o.paidAt?.toISOString() ?? ""]) };
}
export async function callsTable(actor: Actor, b: Ballot): Promise<Table> {
  const { rows } = await listCalls(actor.workspaceId, b, { all: true });
  return { name: `${b.title} call list`, headers: ["Business", "Categories", "Phone", "State", "Note", "Has a page", "Bought", "Won"], rows: rows.map((r) => [r.name, r.categories.join(", "), r.phone, CALL_STATES[r.state], r.note, r.page === "has" ? "yes" : r.page === "asked" ? "asked" : "", r.bought / 100, r.places.map((p) => `${PLACE[p.place]} in ${p.category}`).join(", ")]) };
}
export const TABLES = { winners: winnersTable, votes: votesTable, names: namesTable, readers: readersTable, shops: shopsTable, orders: ordersTable, calls: callsTable };
export type TableName = keyof typeof TABLES;
/** A seller sees businesses and orders, never voters. */
export const SELLER_TABLES: TableName[] = ["shops", "orders", "calls"];

export async function makeTable(actor: Actor, b: Ballot, which: TableName): Promise<Table> {
  if (actor.role === "seller" && !SELLER_TABLES.includes(which)) throw new Problem("Your role does not allow this.", "forbidden");
  const t = await TABLES[which](actor, b);
  await track("export_made", actor, { which });
  if (which === "readers") await audit(actor, "Exported newsletter readers", b.title);
  return t;
}

/** Everything the account holds, without other people's mail addresses beyond what the exports already give. */
export async function exportAccount(actor: Actor): Promise<Record<string, unknown>> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  const people = await (await database()).select({ name: users.name, email: users.email, role: memberships.role }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(eq(memberships.workspaceId, actor.workspaceId));
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.select({ b: ballots, p: publications }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)));
  const list = [];
  for (const { b, p } of rows) {
    if (b.practiceOf) continue;
    list.push({
      publication: p.name, title: b.title, year: b.year, state: PHASE_NAMES[phaseOf(b)], rules: b.rules, dates: { nominateFrom: b.nominateFrom, nominateUntil: b.nominateUntil, voteFrom: b.voteFrom, voteUntil: b.voteUntil },
      result: b.result, names: await namesTable(actor, b), newsletterReaders: await readersTable(actor, b), shops: await shopsTable(actor, b), orders: await ordersTable(actor, b), calls: await callsTable(actor, b), offers: await listOffers(actor.workspaceId, b.id),
      record: await withWorkspace(actor.workspaceId, (tx) => readRecord(tx, b.id)),
    });
  }
  const log = await withWorkspace(actor.workspaceId, (tx) => tx.select({ at: auditLog.createdAt, who: auditLog.actor, action: auditLog.action, detail: auditLog.detail }).from(auditLog).orderBy(asc(auditLog.id)));
  return { account: { name: w!.name, plan: w!.plan, since: w!.createdAt }, people, publications: [...new Map(rows.map((r) => [r.p.id, { name: r.p.name, place: r.p.place, country: r.p.country, region: r.p.region, timezone: r.p.timezone, address: r.p.slug }])).values()], ballots: list, log };
}

/** Takes a person's address out of every ballot. The vote stays as a number, and the mailbox cannot vote again until closing. */
export async function eraseVoter(actor: Actor, typed: string): Promise<{ ballots: number }> {
  const mail = readMailbox(typed);
  if (!mail) throw new Problem("Enter a full email address.");
  // A code that has not left yet still carries the address.
  await (await database()).delete(emails).where(and(eq(emails.workspaceId, actor.workspaceId), inArray(emails.template, ["code", "look"]), eq(emails.recipient, mail.address)));
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    const all = await tx.select({ id: ballots.id, finishedAt: ballots.finishedAt }).from(ballots);
    if (!all.length) return 0;
    const codes = new Map(all.map((b) => [actor.vault.fingerprint(`${b.id}:mail:${mail.box}`), b]));
    const rows = await tx.select({ id: voters.id, code: voters.emailCode, trace: voters.trace }).from(voters).where(inArray(voters.emailCode, [...codes.keys()]));
    for (const r of rows) await tx.update(voters).set({ email: null, optInAt: null, optInText: null, ...(codes.get(r.code!)!.finishedAt ? { emailCode: null, trace: null } : {}) }).where(eq(voters.id, r.id));
    return rows.length;
  });
  await audit(actor, "Erased a voter’s address", `${n} ballots`);
  await track("voter_erased", actor);
  return { ballots: n };
}

const COUNTS = { counted: "Counted", check: "Held", aside: "Set aside" };
/** A group of voters smaller than this could be one person, so it never stands on a line of its own. */
export const SMALLEST = 10;
/**
 * Every vote after the count, added up by name, by what became of it, and why, so that anyone can check the sums. There is no line per reader and
 * no code that stays the same from one line to the next: with those, somebody who knows when a reader voted could find out what they chose.
 */
export async function votesTable(actor: Actor, b: Ballot): Promise<Table> {
  mustBeCounted(b);
  // All reasons of one voter in one word, the strongest first.
  const why = sql<string>`coalesce((select string_agg(f ->> 'reason', ',' order by (f ->> 'points')::int desc, f ->> 'reason') from jsonb_array_elements(${voters.reasons}) f), '')`;
  const own = and(eq(voters.ballotId, b.id), eq(voters.phase, "vote"));
  const { people, votes, paper, names } = await withWorkspace(actor.workspaceId, async (tx) => ({
    people: await tx.select({ status: voters.status, decision: voters.decision, decided: voters.decidedReason, why, n: count() }).from(voters).where(own).groupBy(sql`1, 2, 3, 4`),
    votes: await tx.select({ nominee: picks.nomineeId, status: voters.status, decision: voters.decision, decided: voters.decidedReason, why, n: count() }).from(picks).innerJoin(voters, eq(voters.id, picks.voterId)).where(own).groupBy(sql`1, 2, 3, 4, 5`),
    paper: await tx.select({ nominee: paperVotes.nomineeId, n: paperVotes.votes }).from(paperVotes).where(eq(paperVotes.ballotId, b.id)),
    names: new Map((await tx.select({ id: nominees.id, name: nominees.name, status: nominees.status, category: categories.name, place: sql<number>`(${groups.position} * 1000 + ${categories.position})::int` }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).innerJoin(groups, eq(groups.id, categories.groupId)).where(eq(nominees.ballotId, b.id))).map((n) => [n.id, n])),
  }));
  type Group = Pick<(typeof people)[number], "status" | "decision" | "decided" | "why" | "n">;
  const read = (g: Group) => ({
    result: COUNTS[finalStatus(g.status, g.decision)],
    reason: g.decision ? `Staff: ${{ ...KEEP_REASONS, ...ASIDE_REASONS }[g.decided!]}` : g.status === "counted" ? "" : g.why.split(",").map((r) => REASON_TEXT[r] ?? r).join("; "),
  });
  const size = new Map<string, number>();
  const add = (key: string, n: number) => size.set(key, (size.get(key) ?? 0) + n);
  const big = (key: string) => (size.get(key) ?? 0) >= SMALLEST;
  for (const g of people) { const { result, reason } = read(g); add(`${result}|${reason}`, g.n); }
  // Small groups go together, first by result, then as "not counted", and at last they are left out.
  for (const g of people) { const { result, reason } = read(g); if (!big(`${result}|${reason}`)) add(`${result}|other`, g.n); }
  for (const g of people) { const { result, reason } = read(g); if (result !== "Counted" && !big(`${result}|${reason}`) && !big(`${result}|other`)) add("not", g.n); }
  const shown = (g: Group): [string, string] | null => {
    const { result, reason } = read(g);
    if (big(`${result}|${reason}`)) return [result, reason];
    if (result === "Counted") return [result, ""];
    return big(`${result}|other`) ? [result, "Other reasons"] : big("not") ? ["Not counted", "Other reasons"] : null;
  };
  const sums = new Map<string, number>();
  let left = 0;
  for (const v of votes) {
    const s = shown(v);
    if (!s) { left += v.n; continue; }
    const key = JSON.stringify([v.nominee, ...s]);
    sums.set(key, (sums.get(key) ?? 0) + v.n);
  }
  for (const p of paper) if (names.get(p.nominee)?.status === "approved") sums.set(JSON.stringify([p.nominee, "Paper", "Entered by the publisher"]), p.n);
  const rows = [...sums].map(([key, n]) => { const [nominee, result, reason] = JSON.parse(key) as [string, string, string]; const x = names.get(nominee)!; return { place: x.place, row: [x.category, x.status === "removed" ? `${x.name} (taken off)` : x.name, result, reason, n] }; });
  rows.sort((a, c) => a.place - c.place || a.row.slice(1, 4).join("|").localeCompare(c.row.slice(1, 4).join("|"), "en"));
  return { name: `${b.title} votes`, headers: ["Category", "Name", "Result", "Reason", "Votes"], rows: [...rows.map((r) => r.row), ...(left ? [["All categories", "", "Not counted", `Left out here, because fewer than ${SMALLEST} voters could be recognised by their choices`, left]] : [])] };
}
