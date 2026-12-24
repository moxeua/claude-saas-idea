import "server-only";
import { and, count, eq, gte, isNull, lt, ne } from "drizzle-orm";
import { entitlement, type Entitlement, type Plan } from "@/lib/plans";
import { database, withWorkspace, type Tx } from "../db/client";
import { ballots, memberships, users, voters, workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { track } from "../events";
import { Problem } from "../errors";
import { billingConnected } from "../paddle";

export async function ownerEmails(workspaceId: string) {
  return (await database()).select({ id: users.id, email: users.email, name: users.name, tipsOptOut: users.tipsOptOut }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.role, "owner")));
}
export async function planOf(workspaceId: string): Promise<Entitlement & { suspended: boolean }> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!w) throw new Problem("This account does not exist.", "not_found");
  return { ...entitlement(w), suspended: w.suspendedAt !== null };
}

const yearOf = (now: Date): [Date, Date] => [new Date(Date.UTC(now.getUTCFullYear(), 0, 1)), new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 1))];
/** Confirmed voters this calendar year. Practice runs and voters set aside do not count. */
export async function votersThisYear(tx: Tx, now = new Date()): Promise<number> {
  const [from, to] = yearOf(now);
  const [row] = await tx.select({ n: count() }).from(voters).innerJoin(ballots, eq(ballots.id, voters.ballotId)).where(and(eq(voters.phase, "vote"), gte(voters.createdAt, from), lt(voters.createdAt, to), ne(voters.status, "aside"), isNull(ballots.practiceOf)));
  return row!.n;
}
export const usedVoters = (workspaceId: string, now = new Date()) => withWorkspace(workspaceId, (tx) => votersThisYear(tx, now));

/** True when the winners have to wait for a bigger plan. While no plan can be bought, nobody is held up by that. */
export const mustUpgrade = (plan: Plan, used: number): boolean => billingConnected() && used > plan.voters && plan.id !== "county";

/** One mail at 80% and one at 100%, once a year each. Voting goes on in both cases. */
export async function warnAboutLimit(workspaceId: string, now = new Date()): Promise<void> {
  const [{ plan }, used] = await Promise.all([planOf(workspaceId), usedVoters(workspaceId, now)]);
  const step = used >= plan.voters ? 100 : used >= plan.voters * 0.8 ? 80 : 0;
  if (!step) return;
  const key = `limit:${workspaceId}:${now.getUTCFullYear()}:${plan.id}:${step}`;
  let fresh = false;
  for (const o of await ownerEmails(workspaceId)) fresh = (await sendEmail(o.email, "limit", { name: o.name, used, limit: plan.voters, plan: plan.name, stop: plan.stop, reached: step === 100, onSale: billingConnected() }, { workspaceId, dedupeKey: `${key}:${o.id}` })) || fresh;
  if (fresh) await track("limit_reached", { workspaceId }, { percent: step, plan: plan.id });
}
