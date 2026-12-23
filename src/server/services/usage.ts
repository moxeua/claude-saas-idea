import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { entitlement } from "@/lib/plans";
import { period } from "@/lib/dates";
import { database, type Tx, withWorkspace } from "../db/client";
import { memberships, usage, users, workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { Problem } from "../errors";
import { track } from "../events";

export async function getUsage(workspaceId: string, now = new Date()): Promise<number> {
  return withWorkspace(workspaceId, async (tx) => {
    const [row] = await tx.select({ leads: usage.leads }).from(usage).where(eq(usage.period, period(now)));
    return row?.leads ?? 0;
  });
}

export class OverLimit extends Problem {
  constructor(
    public readonly limit: number,
    public readonly used: number,
    public readonly needed: number,
    public readonly planName: string,
  ) {
    super(`This file has ${needed.toLocaleString("en-US")} new leads, and ${Math.max(0, limit - used).toLocaleString("en-US")} are left this month on the ${planName} plan. Choose a bigger plan or upload fewer rows.`, "limit");
  }
}

export async function planLimit(workspaceId: string): Promise<{ limit: number; planName: string; suspended: boolean }> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!w) throw new Problem("Workspace not found.", "not_found");
  const e = entitlement(w);
  return { limit: e.leads, planName: e.plan.name, suspended: w.suspendedAt !== null };
}

/** Adds to this month's count, or refuses. The row lock makes two uploads at once count correctly. */
export async function spend(tx: Tx, workspaceId: string, amount: number, plan: { limit: number; planName: string }, now = new Date()): Promise<{ before: number; after: number }> {
  if (amount <= 0) return { before: 0, after: 0 };
  const p = period(now);
  await tx.insert(usage).values({ workspaceId, period: p }).onConflictDoNothing();
  const [row] = await tx.select().from(usage).where(eq(usage.period, p)).for("update");
  const before = row!.leads;
  if (before + amount > plan.limit) throw new OverLimit(plan.limit, before, amount, plan.planName);
  await tx.update(usage).set({ leads: sql`${usage.leads} + ${amount}` }).where(eq(usage.period, p));
  return { before, after: before + amount };
}

export async function ownerEmails(workspaceId: string) {
  return (await database()).select({ id: users.id, email: users.email, name: users.name, tipsOptOut: users.tipsOptOut }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.role, "owner")));
}

export async function warnAboutUsage(workspaceId: string, used: number, plan: { limit: number; planName: string }, now = new Date()): Promise<void> {
  if (used < plan.limit * 0.8) return;
  const first = await withWorkspace(workspaceId, (tx) => tx.update(usage).set({ warnedAt: now }).where(and(eq(usage.period, period(now)), isNull(usage.warnedAt))).returning({ p: usage.period }));
  if (!first.length) return;
  for (const o of await ownerEmails(workspaceId)) await sendEmail(o.email, "usageWarning", { used, limit: plan.limit, plan: plan.planName }, { workspaceId });
}

export async function noteBlocked(workspaceId: string, plan: { limit: number; planName: string }, now = new Date()): Promise<void> {
  await track("check_blocked", { workspaceId }, { plan: plan.planName });
  const first = await withWorkspace(workspaceId, async (tx) => {
    await tx.insert(usage).values({ workspaceId, period: period(now) }).onConflictDoNothing();
    return tx.update(usage).set({ blockedAt: now }).where(and(eq(usage.period, period(now)), isNull(usage.blockedAt))).returning({ p: usage.period });
  });
  if (!first.length) return;
  for (const o of await ownerEmails(workspaceId)) await sendEmail(o.email, "usageBlocked", { limit: plan.limit, plan: plan.planName }, { workspaceId });
}
