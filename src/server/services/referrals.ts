import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { longDate } from "@/lib/dates";
import { REFERRAL_LEADS, REFERRAL_MONTHS } from "@/lib/plans";
import { database } from "../db/client";
import { workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { track } from "../events";
import { ownerEmails } from "./usage";

/** Marks the first checked file, and pays out a referral if someone sent this workspace. */
export async function noteActivation(workspaceId: string, now = new Date()): Promise<void> {
  const db = await database();
  const [first] = await db.update(workspaces).set({ activatedAt: now }).where(and(eq(workspaces.id, workspaceId), isNull(workspaces.activatedAt))).returning({ referredBy: workspaces.referredBy });
  if (!first?.referredBy) return;
  const until = new Date(now);
  until.setUTCMonth(until.getUTCMonth() + REFERRAL_MONTHS);
  // A workspace has one bonus at a time, so a referral extends it instead of adding up without end.
  for (const id of [workspaceId, first.referredBy]) {
    const rows = await db.update(workspaces).set({ bonusLeads: REFERRAL_LEADS, bonusUntil: until, ...(id === workspaceId ? { referralRewardedAt: now } : {}) }).where(eq(workspaces.id, id)).returning({ id: workspaces.id });
    if (rows.length) for (const o of await ownerEmails(id)) await sendEmail(o.email, "referralJoined", { leads: REFERRAL_LEADS, until: longDate(until) }, { workspaceId: id });
  }
  await track("referral_joined", { workspaceId: first.referredBy });
}

export async function countReferred(workspaceId: string): Promise<{ joined: number; active: number }> {
  const [row] = await (await database())
    .select({ joined: sql<number>`count(*)::int`, active: sql<number>`count(${workspaces.activatedAt})::int` })
    .from(workspaces)
    .where(eq(workspaces.referredBy, workspaceId));
  return row!;
}
