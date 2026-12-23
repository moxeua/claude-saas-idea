import "server-only";
import { and, count, desc, eq, gte, ilike, isNotNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { period } from "@/lib/dates";
import { entitlement, PLANS } from "@/lib/plans";
import { database } from "../db/client";
import { billingEvents, emails, events, supportMessages, workspaces } from "../db/schema";
import { Problem } from "../errors";

/** Admin sees accounts, plans and counts. Lead contents are never read here. */
export async function listWorkspacesForAdmin(search = "") {
  const db = await database();
  const term = `%${search.trim().replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db
    .select({
      w: workspaces,
      owner: sql<string | null>`(select u.email from memberships m join users u on u.id = m.user_id where m.workspace_id = workspaces.id and m.role = 'owner' order by m.created_at limit 1)`,
      people: sql<number>`(select count(*)::int from memberships m where m.workspace_id = workspaces.id)`,
      used: sql<number>`coalesce((select g.leads from usage g where g.workspace_id = workspaces.id and g.period = ${period()}), 0)::int`,
      total: sql<number>`coalesce((select sum(g.leads) from usage g where g.workspace_id = workspaces.id), 0)::int`,
    })
    .from(workspaces)
    .where(search.trim() ? or(ilike(workspaces.name, term), sql`exists (select 1 from memberships m join users u on u.id = m.user_id where m.workspace_id = workspaces.id and u.email ilike ${term})`) : undefined)
    .orderBy(desc(workspaces.createdAt))
    .limit(200);
  return rows.map(({ w, ...r }) => ({ id: w.id, name: w.name, createdAt: w.createdAt, activatedAt: w.activatedAt, suspendedAt: w.suspendedAt, billingStatus: w.billingStatus, grantedPlan: w.grantedPlan, grantedUntil: w.grantedUntil, plan: entitlement(w), ...r }));
}

export async function grantPlan(workspaceId: string, plan: string, days: number): Promise<void> {
  const p = z.enum(["none", "solo", "team", "network"]).parse(plan);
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
}

export const FUNNEL = [
  { key: "signup_completed", label: "Signed up" },
  { key: "campaign_created", label: "Created a campaign" },
  { key: "file_checked", label: "Checked a file" },
  { key: "delivery_created", label: "Made a delivery" },
  { key: "report_or_review", label: "Got a client's decision" },
  { key: "subscription_started", label: "Pays" },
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
  const [decided] = await db.select({ n: sql<number>`count(distinct ${events.workspaceId})::int` }).from(events).innerJoin(cohort, eq(cohort.id, events.workspaceId)).where(sql`${events.name} in ('delivery_reviewed', 'report_imported')`);
  const n = (name: string) => (name === "signup_completed" ? all!.n : name === "report_or_review" ? decided!.n : (steps.find((s) => s.name === name)?.n ?? 0));
  const visitors = await db.select({ path: events.path, n: sql<number>`count(distinct ${events.visitor})::int` }).from(events).where(and(eq(events.name, "page_viewed"), gte(events.createdAt, since), isNotNull(events.visitor))).groupBy(events.path).orderBy(desc(sql`2`)).limit(20);
  const tools = await db.select({ name: events.name, path: events.path, n: sql<number>`count(distinct ${events.visitor})::int` }).from(events).where(and(sql`${events.name} in ('tool_started', 'tool_completed')`, gte(events.createdAt, since))).groupBy(events.name, events.path);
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
  return { mail, problems };
}

export const supportInbox = async () => (await database()).select().from(supportMessages).orderBy(sql`case ${supportMessages.status} when 'open' then 0 else 1 end`, desc(supportMessages.createdAt)).limit(200);
export async function closeSupport(id: string, closed: boolean): Promise<void> {
  await (await database()).update(supportMessages).set({ status: closed ? "closed" : "open" }).where(eq(supportMessages.id, z.uuid().parse(id)));
}
