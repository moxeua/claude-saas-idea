import "server-only";
import { and, count, desc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { cleanEmail, parseEmail } from "@/engine/email";
import { entitlement } from "@/lib/plans";
import { newToken, sha256, type Vault } from "../crypto";
import { database, withWorkspace } from "../db/client";
import { apiKeys, auditLog, batchChunks, invites, leads, lists, memberships, users, workspaces, type Role } from "../db/schema";
import { sendEmail } from "../email/send";
import { Problem } from "../errors";
import { track } from "../events";
import { emailField } from "./accounts";
import { packList, unpackList, type StoredList } from "@/engine/lists";

/** What a service needs to know about the caller. Built from the session, an API key or a client link. */
export interface Actor {
  workspaceId: string;
  vault: Vault;
  userId: string | null;
  name: string;
}

export async function audit(actor: Pick<Actor, "workspaceId" | "userId" | "name">, action: string, detail = ""): Promise<void> {
  await withWorkspace(actor.workspaceId, (tx) => tx.insert(auditLog).values({ workspaceId: actor.workspaceId, userId: actor.userId, actor: actor.name, action, detail: detail.slice(0, 500) }));
}
export const recentAudit = (workspaceId: string) => withWorkspace(workspaceId, (tx) => tx.select().from(auditLog).orderBy(desc(auditLog.id)).limit(50));

export async function listMembers(workspaceId: string) {
  const db = await database();
  const [members, open] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email, role: memberships.role, joined: memberships.createdAt }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(eq(memberships.workspaceId, workspaceId)).orderBy(memberships.createdAt),
    db.select({ id: invites.id, email: invites.email, role: invites.role, expiresAt: invites.expiresAt }).from(invites).where(and(eq(invites.workspaceId, workspaceId), isNull(invites.acceptedAt))).orderBy(invites.createdAt),
  ]);
  return { members, invites: open };
}

export async function inviteMember(actor: Actor, input: { email: string; role: string }): Promise<void> {
  const email = emailField.parse(input.email);
  const role = z.enum(["admin", "member"]).parse(input.role);
  const db = await database();
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  const { members, invites: open } = await listMembers(actor.workspaceId);
  if (members.some((m) => m.email === email)) throw new Problem("That person is already in the workspace.", "conflict");
  const plan = entitlement(workspace!).plan;
  const waiting = open.filter((i) => i.expiresAt > new Date() && i.email !== email).length;
  if (members.length + waiting >= plan.people) throw new Problem(`The ${plan.name} plan covers ${plan.people} ${plan.people === 1 ? "person" : "people"}. Choose a bigger plan to add someone.`, "limit");
  const token = newToken();
  await db.delete(invites).where(and(eq(invites.workspaceId, actor.workspaceId), eq(invites.email, email), isNull(invites.acceptedAt)));
  await db.insert(invites).values({ tokenHash: sha256(token), workspaceId: actor.workspaceId, email, role, invitedBy: actor.userId, expiresAt: new Date(Date.now() + 7 * 86_400_000) });
  await sendEmail(email, "invite", { by: actor.name, workspace: workspace!.name, token }, { workspaceId: actor.workspaceId });
  await audit(actor, "Invited a colleague", `${email} as ${role}`);
  await track("invite_sent", actor);
}

export async function cancelInvite(actor: Actor, id: string): Promise<void> {
  await (await database()).delete(invites).where(and(eq(invites.id, id), eq(invites.workspaceId, actor.workspaceId), isNull(invites.acceptedAt)));
}

export async function changeRole(actor: Actor, userId: string, role: Role): Promise<void> {
  const next = z.enum(["owner", "admin", "member"]).parse(role);
  await guardLastOwner(actor.workspaceId, userId, next);
  await (await database()).update(memberships).set({ role: next }).where(and(eq(memberships.workspaceId, actor.workspaceId), eq(memberships.userId, userId)));
  await audit(actor, "Changed a role", next);
}
export async function removeMember(actor: Actor, userId: string): Promise<void> {
  await guardLastOwner(actor.workspaceId, userId, null);
  await (await database()).delete(memberships).where(and(eq(memberships.workspaceId, actor.workspaceId), eq(memberships.userId, userId)));
  await audit(actor, "Removed a person");
}
async function guardLastOwner(workspaceId: string, userId: string, next: Role | null) {
  const db = await database();
  const [member] = await db.select().from(memberships).where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.userId, userId)));
  if (!member) throw new Problem("That person is not in the workspace.", "not_found");
  if (member.role !== "owner" || next === "owner") return;
  const [others] = await db.select({ n: count() }).from(memberships).where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.role, "owner"), ne(memberships.userId, userId)));
  if (!others!.n) throw new Problem("A workspace needs at least one owner.", "conflict");
}

export const workspaceSettingsSchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(80),
  currency: z.enum(["USD", "EUR", "GBP", "CAD", "AUD", "INR", "ILS", "CHF", "SEK", "NZD", "SGD", "ZAR"]),
  retentionDays: z.coerce.number().int().min(7, "Keep data for at least 7 days.").max(365, "Keep data for at most 365 days."),
});
export async function updateWorkspace(actor: Actor, input: z.input<typeof workspaceSettingsSchema>): Promise<void> {
  await (await database()).update(workspaces).set(workspaceSettingsSchema.parse(input)).where(eq(workspaces.id, actor.workspaceId));
  await audit(actor, "Changed workspace settings");
}

export async function createApiKey(actor: Actor, name: string): Promise<string> {
  const key = `pm_${newToken(24)}`;
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [open] = await tx.select({ n: count() }).from(apiKeys).where(isNull(apiKeys.revokedAt));
    if (open!.n >= 10) throw new Problem("You can have 10 keys. Remove one first.", "limit");
    await tx.insert(apiKeys).values({ workspaceId: actor.workspaceId, name: z.string().trim().min(1, "Name the key.").max(60).parse(name), prefix: key.slice(0, 9), keyHash: sha256(key), createdBy: actor.userId });
  });
  await audit(actor, "Created an API key", name);
  return key;
}
export const listApiKeys = (workspaceId: string) => withWorkspace(workspaceId, (tx) => tx.select({ id: apiKeys.id, name: apiKeys.name, prefix: apiKeys.prefix, createdAt: apiKeys.createdAt, lastUsedAt: apiKeys.lastUsedAt }).from(apiKeys).where(isNull(apiKeys.revokedAt)).orderBy(apiKeys.createdAt));
export async function revokeApiKey(actor: Actor, id: string): Promise<void> {
  await withWorkspace(actor.workspaceId, (tx) => tx.update(apiKeys).set({ revokedAt: new Date() }).where(eq(apiKeys.id, id)));
  await audit(actor, "Removed an API key");
}

/**
 * Finds everything stored about one address and removes it. The one-way code stays
 * on a do-not-send list if asked, so the person is not delivered again by accident.
 */
export async function erasePerson(actor: Actor, rawEmail: string, block: boolean): Promise<{ leads: number; lists: number }> {
  const email = cleanEmail(rawEmail);
  if (!parseEmail(email)) throw new Problem("Enter a full email address.");
  const fp = actor.vault.fingerprint(`email:${email}`);
  const result = await withWorkspace(actor.workspaceId, async (tx) => {
    const erased = await tx.update(leads).set({ data: null, purgedAt: new Date(), personFp: null, ...(block ? {} : { emailFp: null }) }).where(eq(leads.emailFp, fp)).returning({ id: leads.id });
    // Unfinished uploads are cleared whole, because their rows cannot be searched one by one.
    await tx.delete(batchChunks);
    let touched = 0;
    for (const l of await tx.select().from(lists)) {
      const stored = actor.vault.openJson<StoredList>(l.payload, `list:${l.id}`);
      if (block || !stored.emails.includes(email)) continue;
      const next = { ...stored, emails: stored.emails.filter((e) => e !== email) };
      await tx.update(lists).set({ payload: actor.vault.sealJson(next, `list:${l.id}`), entries: l.entries - 1 }).where(eq(lists.id, l.id));
      touched++;
    }
    return { leads: erased.length, lists: touched };
  });
  if (block) await addToWorkspaceBlockList(actor, email);
  await audit(actor, "Erased a person", `${result.leads} leads, ${result.lists} lists`);
  await track("person_erased", actor);
  return result;
}

const BLOCK_LIST = "Erased and opted-out people";
async function addToWorkspaceBlockList(actor: Actor, email: string) {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [existing] = await tx.select().from(lists).where(and(isNull(lists.clientId), isNull(lists.campaignId), eq(lists.name, BLOCK_LIST)));
    if (existing) {
      const stored = unpackList(BLOCK_LIST, actor.vault.openJson<StoredList>(existing.payload, `list:${existing.id}`));
      stored.emails.add(email);
      await tx.update(lists).set({ payload: actor.vault.sealJson(packList(stored), `list:${existing.id}`), entries: stored.emails.size + stored.domains.size + stored.companies.size, updatedAt: new Date() }).where(eq(lists.id, existing.id));
      return;
    }
    const id = crypto.randomUUID();
    await tx.insert(lists).values({ id, workspaceId: actor.workspaceId, kind: "exclusion", name: BLOCK_LIST, entries: 1, payload: actor.vault.sealJson({ emails: [email], domains: [], companies: [] } satisfies StoredList, `list:${id}`) });
  });
}

/** Removes the workspace and everything in it. The encryption key goes with it. */
export async function deleteWorkspace(actor: Actor, confirmName: string): Promise<void> {
  const db = await database();
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  if (!workspace) throw new Problem("The workspace is already gone.", "not_found");
  if (confirmName.trim() !== workspace.name) throw new Problem("Type the workspace name exactly as shown.");
  if (workspace.paddleSubscriptionId && (workspace.billingStatus === "active" || workspace.billingStatus === "past_due") && !workspace.cancelsAt) throw new Problem("Cancel the subscription under Plan and usage first, so you are not charged again.", "conflict");
  await db.delete(workspaces).where(eq(workspaces.id, actor.workspaceId));
  await track("workspace_deleted", { userId: actor.userId });
}

