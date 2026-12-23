import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import { longDate, period } from "@/lib/dates";
import { entitlement, PLANS } from "@/lib/plans";
import { Vault } from "../crypto";
import { database, withWorkspace } from "../db/client";
import { authTokens, batches, campaigns, deliveries, emails, events, invites, leads, memberships, rateLimits, sessions, supportMessages, usage, users, workspaces } from "../db/schema";
import { retryEmails, sendEmail } from "../email/send";
import { env } from "../env";
import { report } from "../errors";
import { closeDue } from "./deliveries";
import { stopTipsLink } from "./support";
import { ownerEmails } from "./usage";

const DAY = 86_400_000;
type Workspace = typeof workspaces.$inferSelect;

/**
 * Everything that happens without a person. Each step can run twice without doing
 * anything twice, so the schedule does not have to be exact.
 */
export async function runJobs(now = new Date()): Promise<Record<string, number>> {
  const db = await database();
  const done = { emails: 0, reminders: 0, closed: 0, purged: 0, trials: 0, nudges: 0, errors: 0 };
  const all = await db.select().from(workspaces);
  for (const w of all) {
    try {
      done.reminders += await remindClients(w, now);
      done.closed += await closeDue(w.id, now);
      done.purged += await purge(w, now);
      done.trials += await trialNotes(w, now);
      done.nudges += await setupNudge(w, now);
    } catch (e) {
      done.errors++;
      await report(e, "jobs");
    }
  }
  await tidyUp(now);
  done.emails = await retryEmails(now);
  return done;
}

/** One reminder per delivery, two days before the review period ends. */
async function remindClients(w: Workspace, now: Date): Promise<number> {
  if (w.suspendedAt) return 0;
  const vault = new Vault(w.id, w.dataKey);
  const due = await withWorkspace(w.id, async (tx) => {
    const rows = await tx
      .select({ d: deliveries, campaign: campaigns.name, autoAccept: campaigns.autoAccept, waiting: sql<number>`(select count(*)::int from ${leads} where ${leads.deliveryId} = ${deliveries.id} and ${leads.status} = 'delivered')` })
      .from(deliveries)
      .innerJoin(campaigns, eq(campaigns.id, deliveries.campaignId))
      .where(and(eq(deliveries.channel, "link"), isNull(deliveries.closedAt), isNull(deliveries.reviewedAt), isNull(deliveries.revokedAt), isNull(deliveries.remindedAt), gt(deliveries.reviewDueAt, now), lt(deliveries.reviewDueAt, new Date(now.getTime() + 2 * DAY)), lt(deliveries.deliveredAt, new Date(now.getTime() - DAY))));
    const send = rows.filter((r) => r.waiting > 0 && r.d.recipients.length);
    if (send.length) await tx.update(deliveries).set({ remindedAt: now }).where(inArray(deliveries.id, send.map((r) => r.d.id)));
    return send;
  });
  for (const r of due) {
    const link = `${env().APP_URL}/d/${vault.openJson<string>(r.d.tokenSealed!, "delivery-link")}`;
    for (const to of r.d.recipients) await sendEmail(to, "windowClosing", { from: w.name, campaign: r.campaign, waiting: r.waiting, due: longDate(r.d.reviewDueAt), link, autoAccept: r.autoAccept }, { workspaceId: w.id });
  }
  return due.length;
}

/** Empties lead details after the retention period. One-way codes stay, so duplicates are still found. */
async function purge(w: Workspace, now: Date): Promise<number> {
  const before = new Date(now.getTime() - w.retentionDays * DAY);
  return withWorkspace(w.id, async (tx) => {
    await tx.delete(batches).where(and(eq(batches.status, "uploading"), lt(batches.createdAt, new Date(now.getTime() - DAY))));
    const rows = await tx.update(leads).set({ data: null, purgedAt: now }).where(and(isNotNull(leads.data), lt(leads.createdAt, before))).returning({ id: leads.id });
    return rows.length;
  });
}

async function trialNotes(w: Workspace, now: Date): Promise<number> {
  if (!w.trialEndsAt || w.billingStatus !== "none" || w.suspendedAt) return 0;
  const left = w.trialEndsAt.getTime() - now.getTime();
  if (left > 3 * DAY || left < -3 * DAY) return 0;
  // Someone who was given a plan does not lose anything, so there is nothing to say.
  if (entitlement(w, new Date(w.trialEndsAt.getTime() + 1000)).plan.id !== "free") return 0;
  const used = await withWorkspace(w.id, async (tx) => (await tx.select({ n: usage.leads }).from(usage).where(eq(usage.period, period(now))))[0]?.n ?? 0);
  for (const o of await ownerEmails(w.id)) {
    if (left > 0) await sendEmail(o.email, "trialEnding", { name: o.name, ends: longDate(w.trialEndsAt), used, freeLeads: PLANS.free.leads }, { workspaceId: w.id, dedupeKey: `trial-ending:${w.id}:${o.id}` });
    else await sendEmail(o.email, "trialEnded", { name: o.name, freeLeads: PLANS.free.leads }, { workspaceId: w.id, dedupeKey: `trial-ended:${w.id}:${o.id}` });
  }
  return 1;
}

/** One tip, two days after signing up, only if no file was checked. */
async function setupNudge(w: Workspace, now: Date): Promise<number> {
  const age = now.getTime() - w.createdAt.getTime();
  if (w.activatedAt || w.suspendedAt || age < 2 * DAY || age > 6 * DAY) return 0;
  const people = await (await database()).select({ id: users.id, email: users.email, name: users.name }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.workspaceId, w.id), eq(memberships.role, "owner"), eq(users.tipsOptOut, false), isNotNull(users.emailVerifiedAt)));
  for (const p of people) await sendEmail(p.email, "setup", { name: p.name, unsubscribe: stopTipsLink(p.id) }, { workspaceId: w.id, dedupeKey: `setup:${p.id}` });
  return people.length;
}

async function tidyUp(now: Date): Promise<void> {
  const db = await database();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(authTokens).where(lt(authTokens.expiresAt, ago(7)));
  await db.delete(invites).where(and(isNull(invites.acceptedAt), lt(invites.expiresAt, ago(30))));
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, ago(2)));
  await db.delete(emails).where(and(ne(emails.status, "queued"), lt(emails.createdAt, ago(90))));
  await db.delete(events).where(lt(events.createdAt, ago(400)));
  await db.delete(supportMessages).where(and(eq(supportMessages.status, "closed"), lt(supportMessages.createdAt, ago(365))));
}
