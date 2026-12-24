import "server-only";
import { and, asc, count, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { phaseOf, PHASE_NAMES, ASIDE_REASONS, MIN_SHOWN, REASON_TEXT } from "@/lib/ballot";
import { CALL_STATES } from "@/lib/calls";
import { dayIn } from "@/lib/dates";
import { database, withWorkspace } from "../db/client";
import { auditLog, ballots, categories, emails, groups, memberships, nominees, paperVotes, picks, publications, users, voters, workspaces } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { readMailbox } from "@/lib/mailbox";
import { listCalls } from "./calls";
import type { Ballot } from "./public";
import { listOffers, listOrders, listShops } from "./selling";
import { listNames } from "./names";
import { addLine, readRecord } from "./record";
import { withoutSmall } from "./result";
import { audit, type Actor } from "./workspaces";

export interface Table {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}
const PLACE = ["", "First", "Second", "Third"];
const SMALL = `fewer than ${MIN_SHOWN}`;

function mustBeCounted(b: Ballot) {
  if (!b.finishedAt || !b.result) throw new Problem("The standings are sealed until the count is finished.", "conflict");
}
export async function winnersTable(actor: Actor, b: Ballot): Promise<Table> {
  mustBeCounted(b);
  const cats = await withWorkspace(actor.workspaceId, (tx) => tx.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.ballotId, b.id)));
  const name = new Map(cats.map((c) => [c.id, c.name]));
  return { name: `${b.title} winners`, headers: ["Category", "Place", "Name", "Votes", "Paper votes"], rows: withoutSmall(b.result!).categories.flatMap((c) => c.winners.map((w) => [name.get(c.id) ?? "", PLACE[w.place]!, w.name, ...(w.votes < 0 ? [SMALL, ""] : [w.votes, w.paper])])) };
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
/** While names are proposed one by one, a new address next to a new name would tell who proposed it. */
export const readersClosed = (b: Ballot) => phaseOf(b) === "nominate";
export async function readersTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = readersClosed(b) ? [] : await withWorkspace(actor.workspaceId, (tx) => tx.select({ email: voters.email, at: voters.optInAt, text: voters.optInText, zone: publications.timezone }).from(voters).innerJoin(ballots, eq(ballots.id, voters.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(and(eq(voters.ballotId, b.id), isNotNull(voters.optInAt), isNotNull(voters.email))).orderBy(asc(voters.optInAt)));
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
  return { name: `${b.title} orders`, headers: ["Date", "Business", "Email", "Offer", "Category", "Price", "Currency", "State", "Paid at"], rows: rows.map((o) => [dayIn(o.zone, o.createdAt), o.shop, o.email, o.offer, o.category ?? "", o.priceCents / 100, o.currency, o.ranOut ? "ran out" : o.status, o.paidAt ? dayIn(o.zone, o.paidAt) : ""]) };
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
  if (which === "readers" && readersClosed(b)) throw new Problem("This list opens when nominations have closed. Until then, a new address next to a new name could tell who proposed it.", "conflict");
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
    const all = await tx.select({ id: ballots.id, workspaceId: ballots.workspaceId, openedAt: ballots.openedAt, finishedAt: ballots.finishedAt }).from(ballots);
    if (!all.length) return 0;
    const codes = new Map(all.map((b) => [actor.vault.fingerprint(`${b.id}:mail:${mail.box}`), b]));
    const rows = await tx.select({ id: voters.id, code: voters.emailCode, trace: voters.trace, phase: voters.phase }).from(voters).where(inArray(voters.emailCode, [...codes.keys()]));
    for (const r of rows) await tx.update(voters).set({ email: null, optInAt: null, optInText: null, ...(codes.get(r.code!)!.finishedAt ? { emailCode: null, trace: null } : {}) }).where(eq(voters.id, r.id));
    // Bought mailboxes that are erased cannot be asked whether they voted. So readers see how often this happened before the count.
    for (const b of new Set(rows.filter((r) => r.phase === "vote").map((r) => codes.get(r.code!)!))) if (b.openedAt && !b.finishedAt) await addLine(tx, b, "The publisher", "erased", { voters: 1 });
    return rows.length;
  });
  await audit(actor, "Erased a voter’s address", `${n} ballots`);
  await track("voter_erased", actor);
  return { ballots: n };
}

const LEFT_OUT = { check: "Held", aside: "Set aside" };
/**
 * Every vote after the count, added up, so that anyone can check the sums: per name what counted, and for the whole ballot what did not and why.
 * Not per name what did not count: staff choose whom to keep or set aside, so with nine voters of their own and one neighbor in a group they
 * would read the neighbor's ballot out of it. And a small category only in one sum, for the same reason.
 */
export async function votesTable(actor: Actor, b: Ballot): Promise<Table> {
  mustBeCounted(b);
  // The strongest reason of the checks in one word.
  const why = sql<string | null>`(select f ->> 'reason' from jsonb_array_elements(${voters.reasons}) f order by (f ->> 'points')::int desc, f ->> 'reason' limit 1)`;
  const final = sql<"counted" | "check" | "aside">`case ${voters.decision} when 'keep' then 'counted' when 'aside' then 'aside' else ${voters.status} end`;
  const own = and(eq(voters.ballotId, b.id), eq(voters.phase, "vote"));
  const { counted: all, left, paper, names } = await withWorkspace(actor.workspaceId, async (tx) => ({
    counted: await tx.select({ nominee: picks.nomineeId, n: count() }).from(picks).innerJoin(voters, eq(voters.id, picks.voterId)).where(and(own, sql`${final} = 'counted'`)).groupBy(picks.nomineeId),
    left: await tx.select({ final, staff: sql<string | null>`case when ${voters.decision} = 'aside' then ${voters.decidedReason} end`, why, votes: count() }).from(picks).innerJoin(voters, eq(voters.id, picks.voterId)).where(and(own, sql`${final} <> 'counted'`)).groupBy(sql`1, 2, 3`),
    paper: await tx.select({ nominee: paperVotes.nomineeId, n: paperVotes.votes }).from(paperVotes).where(eq(paperVotes.ballotId, b.id)),
    names: new Map((await tx.select({ id: nominees.id, name: nominees.name, status: nominees.status, categoryId: categories.id, category: categories.name, place: sql<number>`(${groups.position} * 1000 + ${categories.position})::int` }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).innerJoin(groups, eq(groups.id, categories.groupId)).where(eq(nominees.ballotId, b.id))).map((n) => [n.id, n])),
  }));
  const small = new Set(b.result!.categories.filter((c) => c.votes < MIN_SHOWN).map((c) => c.id));
  const counted = all.filter((x) => !small.has(names.get(x.nominee)!.categoryId));
  const line = (nominee: string, result: string, n: number) => { const x = names.get(nominee)!; return { place: x.place, row: [x.category, x.status === "removed" ? `${x.name} (taken off)` : x.name, result, "", n] as (string | number)[] }; };
  const rows = [...counted.map((x) => line(x.nominee, "Counted", x.n)), ...paper.filter((p) => names.get(p.nominee)?.status === "approved").map((p) => line(p.nominee, "Paper", p.n))];
  for (const id of small) {
    const own = all.filter((x) => names.get(x.nominee)!.categoryId === id);
    if (own.length) { const x = names.get(own[0]!.nominee)!; rows.push({ place: x.place, row: [x.category, "All names together", "Counted", `Under ${MIN_SHOWN} votes, so not by name`, own.reduce((s, y) => s + y.n, 0)] }); }
  }
  rows.sort((x, y) => x.place - y.place || x.row.slice(1, 3).join("|").localeCompare(y.row.slice(1, 3).join("|"), "en"));
  const sums = new Map<string, number>();
  for (const x of left) { const reason = x.staff ? `Staff: ${ASIDE_REASONS[x.staff as keyof typeof ASIDE_REASONS]}` : (REASON_TEXT[x.why ?? ""] ?? "Other reasons"); const key = JSON.stringify([LEFT_OUT[x.final as "check" | "aside"], reason]); sums.set(key, (sums.get(key) ?? 0) + x.votes); }
  return { name: `${b.title} votes`, headers: ["Category", "Name", "Result", "Reason", "Votes"], rows: [...rows.map((r) => r.row), ...[...sums].sort().map(([key, n]) => ["All categories", "", ...(JSON.parse(key) as [string, string]), n])] };
}
