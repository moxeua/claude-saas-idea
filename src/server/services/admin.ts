import "server-only";
import { and, count, desc, eq, gte, ilike, isNotNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { entitlement, PAID_PLANS, PLANS } from "@/lib/plans";
import { database, withWorkspace } from "../db/client";
import { ballots, billingEvents, emails, events, facts, nominees, publications, reports, supportMessages, workspaces } from "../db/schema";
import { Problem } from "../errors";
import { cloudRangesAge } from "../network";
import type { LastRun } from "./jobs";
import { removeName } from "./names";
import { forget } from "./public";
import { addLine } from "./record";

/** The owner's desk sees accounts, plans and counts. Voters and standings are never read here. */
export async function listWorkspacesForAdmin(search = "") {
  const db = await database();
  const term = `%${search.trim().replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db
    .select({
      w: workspaces,
      owner: sql<string | null>`(select u.email from memberships m join users u on u.id = m.user_id where m.workspace_id = workspaces.id and m.role = 'owner' order by m.created_at limit 1)`,
      people: sql<number>`(select count(*)::int from memberships m where m.workspace_id = workspaces.id)`,
      ballots: sql<number>`(select count(*)::int from ballots b where b.workspace_id = workspaces.id and b.practice_of is null)`,
      open: sql<number>`(select count(*)::int from ballots b where b.workspace_id = workspaces.id and b.practice_of is null and b.published_at is not null and b.winners_at is null)`,
      voters: sql<number>`(select count(*)::int from voters v join ballots b on b.id = v.ballot_id where v.workspace_id = workspaces.id and v.phase = 'vote' and b.practice_of is null and v.status <> 'aside')`,
    })
    .from(workspaces)
    .where(search.trim() ? or(ilike(workspaces.name, term), sql`exists (select 1 from memberships m join users u on u.id = m.user_id where m.workspace_id = workspaces.id and u.email ilike ${term})`) : undefined)
    .orderBy(desc(workspaces.createdAt))
    .limit(200);
  return rows.map(({ w, ...r }) => ({ id: w.id, name: w.name, createdAt: w.createdAt, suspendedAt: w.suspendedAt, billingStatus: w.billingStatus, grantedPlan: w.grantedPlan, grantedUntil: w.grantedUntil, plan: entitlement(w), ...r }));
}

export async function grantPlan(workspaceId: string, plan: string, days: number): Promise<void> {
  const p = z.enum(["none", ...PAID_PLANS]).parse(plan);
  const n = z.coerce.number().int().min(1, "Use at least 1 day.").max(3_650).parse(days);
  const rows = await (await database())
    .update(workspaces)
    .set(p === "none" ? { grantedPlan: null, grantedUntil: null } : { grantedPlan: p, grantedUntil: new Date(Date.now() + n * 86_400_000) })
    .where(eq(workspaces.id, workspaceId))
    .returning({ id: workspaces.id });
  if (!rows.length) throw new Problem("Workspace not found.", "not_found");
}
export async function setSuspended(workspaceId: string, suspended: boolean): Promise<void> {
  await (await database()).update(workspaces).set({ suspendedAt: suspended ? new Date() : null }).where(eq(workspaces.id, workspaceId));
  forget();
}

/** Every public ballot, for the rare case that one has to go. */
export async function publicBallotsForAdmin() {
  return (await database()).select({ id: ballots.id, title: ballots.title, slug: ballots.slug, paper: publications.name, paperSlug: publications.slug, account: workspaces.name, publishedAt: ballots.publishedAt, voteUntil: ballots.voteUntil, winnersAt: ballots.winnersAt, removedAt: ballots.removedAt }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)).innerJoin(workspaces, eq(workspaces.id, ballots.workspaceId)).where(and(isNotNull(ballots.publishedAt), sql`${ballots.practiceOf} is null`)).orderBy(desc(ballots.publishedAt)).limit(200);
}
export async function takeDown(ballotId: string, down: boolean): Promise<void> {
  const [b] = await (await database()).update(ballots).set({ removedAt: down ? new Date() : null }).where(eq(ballots.id, z.uuid().parse(ballotId))).returning();
  if (!b) throw new Problem("Ballot not found.", "not_found");
  await withWorkspace(b.workspaceId, (tx) => addLine(tx, b, "Fairest", down ? "taken_down" : "put_back"));
  forget(ballotId);
}
export async function reportsForAdmin() {
  return (await database()).select({ r: reports, entry: nominees.name, title: ballots.title, slug: ballots.slug, paperSlug: publications.slug, paper: publications.name }).from(reports).innerJoin(ballots, eq(ballots.id, reports.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).leftJoin(nominees, eq(nominees.id, reports.nomineeId)).orderBy(sql`case ${reports.status} when 'open' then 0 else 1 end`, desc(reports.createdAt)).limit(100);
}
export async function removeEntryAsOwner(ballotId: string, nomineeId: string, reason: string): Promise<void> {
  const [b] = await (await database()).select().from(ballots).where(eq(ballots.id, z.uuid().parse(ballotId)));
  if (!b) throw new Problem("Ballot not found.", "not_found");
  await removeName({ workspaceId: b.workspaceId }, b, nomineeId, reason, "Fairest");
}

export const FUNNEL = [
  { key: "signed_up", label: "Signed up" },
  { key: "address_confirmed", label: "Confirmed the address" },
  { key: "ballot_created", label: "Made a ballot" },
  { key: "practice_run", label: "Saw a full practice count" },
  { key: "ballot_published", label: "Went public" },
  { key: "voters_25", label: "First 25 voters" },
  { key: "checkout_opened", label: "Opened the checkout" },
  { key: "plan_started", label: "Pays" },
  { key: "winners_published", label: "Published winners" },
] as const;

/** Follows the workspaces created in the period through each step, whenever the step happened. */
export async function funnel(days: number) {
  const db = await database();
  const since = new Date(Date.now() - days * 86_400_000);
  const cohort = db.select({ id: workspaces.id }).from(workspaces).where(gte(workspaces.createdAt, since)).as("cohort");
  const [all] = await db.select({ n: count() }).from(cohort);
  const steps = await db
    .select({ name: events.name, n: sql<number>`count(distinct ${events.workspaceId})::int` })
    .from(events)
    .innerJoin(cohort, eq(cohort.id, events.workspaceId))
    .groupBy(events.name);
  const n = (name: string) => (name === "signed_up" ? all!.n : (steps.find((s) => s.name === name)?.n ?? 0));
  const visitors = await db.select({ path: events.path, n: sql<number>`count(distinct ${events.visitor})::int` }).from(events).where(and(eq(events.name, "page_seen"), gte(events.createdAt, since), isNotNull(events.visitor))).groupBy(events.path).orderBy(desc(sql`2`)).limit(20);
  const tools = await db.select({ name: events.name, path: events.path, n: sql<number>`count(distinct ${events.visitor})::int` }).from(events).where(and(eq(events.name, "tool_used"), gte(events.createdAt, since))).groupBy(events.name, events.path);
  return { steps: FUNNEL.map((f) => ({ ...f, n: n(f.key) })), visitors, tools };
}

export async function money() {
  const db = await database();
  const paying = await db.select({ plan: workspaces.plan, interval: workspaces.billingInterval, status: workspaces.billingStatus, n: count() }).from(workspaces).where(sql`${workspaces.billingStatus} in ('active', 'past_due')`).groupBy(workspaces.plan, workspaces.billingInterval, workspaces.billingStatus);
  const mrr = paying.reduce((s, p) => s + p.n * (p.interval === "year" ? PLANS[p.plan].yearly / 12 : PLANS[p.plan].monthly), 0);
  const recent = await db.select().from(billingEvents).orderBy(desc(billingEvents.receivedAt)).limit(30);
  return { paying: paying.reduce((s, p) => s + p.n, 0), mrr: Math.round(mrr), recent };
}

export async function systemState() {
  const db = await database();
  const mail = await db.select({ status: emails.status, n: count() }).from(emails).groupBy(emails.status);
  const problems = await db.select({ id: emails.id, template: emails.template, status: emails.status, error: emails.error, createdAt: emails.createdAt }).from(emails).where(sql`${emails.status} in ('failed', 'held')`).orderBy(desc(emails.createdAt)).limit(20);
  const [waiting] = await db.select({ oldest: sql<string | null>`min(${emails.createdAt})::text`, code: sql<string | null>`min(${emails.createdAt}) filter (where ${emails.urgent})::text` }).from(emails).where(eq(emails.status, "queued"));
  const [jobs] = await db.select({ payload: facts.payload }).from(facts).where(eq(facts.key, "jobs"));
  const date = (v: string | null | undefined) => (v ? new Date(v) : null);
  return { mail, problems, oldest: date(waiting?.oldest), oldestCode: date(waiting?.code), jobs: (jobs?.payload as LastRun | undefined) ?? null, ranges: await cloudRangesAge() };
}

export const supportInbox = async () => (await database()).select().from(supportMessages).orderBy(sql`case ${supportMessages.status} when 'open' then 0 else 1 end`, desc(supportMessages.createdAt)).limit(200);
export async function closeSupport(id: string, closed: boolean): Promise<void> {
  await (await database()).update(supportMessages).set({ status: closed ? "closed" : "open" }).where(eq(supportMessages.id, z.uuid().parse(id)));
}
