import "server-only";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { phaseOf, PHASE_NAMES } from "@/lib/ballot";
import { isoDay } from "@/lib/dates";
import { database, withWorkspace } from "../db/client";
import { auditLog, ballots, categories, memberships, publications, users, voters, workspaces } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { readMailbox } from "@/lib/mailbox";
import type { Ballot } from "./public";
import { listOffers, listOrders, listShops } from "./selling";
import { listNames } from "./names";
import { readRecord } from "./record";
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
  return { name: `${b.title} names`, headers: ["Group", "Category", "Name", "State", "Nominations", "Claimed by the shop"], rows: all.flatMap((c) => c.names.map((n) => [c.group, c.name, n.name, n.status, n.nominations, n.shop ? "yes" : ""])) };
}
/** Only readers who ticked the box, with the moment and the words they agreed to. */
export async function readersTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.select({ email: voters.email, at: voters.optInAt, text: voters.optInText }).from(voters).where(and(eq(voters.ballotId, b.id), isNotNull(voters.optInAt), isNotNull(voters.email))).orderBy(asc(voters.optInAt)));
  const seen = new Set<string>();
  const out = rows.map((r) => [actor.vault.openJson<string>(r.email!, `voter:${b.id}`), r.at!.toISOString(), r.text ?? ""]).filter(([e]) => !seen.has(e!) && seen.add(e!));
  return { name: `${b.title} newsletter readers`, headers: ["Email", "Agreed at", "Agreed to"], rows: out };
}
export async function shopsTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = await listShops(actor.workspaceId, b.id);
  return { name: `${b.title} shops`, headers: ["Shop", "Contact", "Email", "State", "Categories", "Views", "Clicks", "Bought"], rows: rows.map((s) => [s.name, s.contact, s.email, s.state, s.categories.join(", "), s.views, s.clicks, s.bought / 100]) };
}
export async function ordersTable(actor: Actor, b: Ballot): Promise<Table> {
  const rows = await listOrders(actor.workspaceId, b.id);
  return { name: `${b.title} orders`, headers: ["Date", "Shop", "Email", "Offer", "Category", "Price", "Currency", "State", "Paid at"], rows: rows.map((o) => [isoDay(o.createdAt), o.shop, o.email, o.offer, o.category ?? "", o.priceCents / 100, o.currency, o.ranOut ? "ran out" : o.status, o.paidAt?.toISOString() ?? ""]) };
}
export const TABLES = { winners: winnersTable, names: namesTable, readers: readersTable, shops: shopsTable, orders: ordersTable };
export type TableName = keyof typeof TABLES;
/** A seller sees shops and orders, never voters. */
export const SELLER_TABLES: TableName[] = ["shops", "orders"];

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
      result: b.result, names: await namesTable(actor, b), newsletterReaders: await readersTable(actor, b), shops: await shopsTable(actor, b), orders: await ordersTable(actor, b), offers: await listOffers(actor.workspaceId, b.id),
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
