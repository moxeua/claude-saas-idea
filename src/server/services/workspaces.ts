import "server-only";
import { and, count, desc, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { entitlement } from "@/lib/plans";
import { newToken, sha256, type Vault } from "../crypto";
import { database, withWorkspace, type Tx } from "../db/client";
import { auditLog, ballots, gone, invites, memberships, publications, users, workspaces, type Role } from "../db/schema";
import { sendEmail } from "../email/send";
import { Problem } from "../errors";
import { track } from "../events";
import { emailField } from "./accounts";
import { leadsAway } from "@/lib/names";

/** What a service needs to know about the caller. Built from the session. */
export interface Actor {
  workspaceId: string;
  vault: Vault;
  userId: string | null;
  name: string;
  role: Role;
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
  const role = z.enum(["editor", "seller"]).parse(input.role);
  const db = await database();
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  const { members, invites: open } = await listMembers(actor.workspaceId);
  if (members.some((m) => m.email === email)) throw new Problem("That person is already on the account.", "conflict");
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
  const next = z.enum(["owner", "editor", "seller"]).parse(role);
  await (await database()).transaction(async (tx) => {
    await guardLastOwner(tx, actor.workspaceId, userId, next);
    await tx.update(memberships).set({ role: next }).where(and(eq(memberships.workspaceId, actor.workspaceId), eq(memberships.userId, userId)));
  });
  await audit(actor, "Changed a role", next);
}
export async function removeMember(actor: Actor, userId: string): Promise<void> {
  await (await database()).transaction(async (tx) => {
    await guardLastOwner(tx, actor.workspaceId, userId, null);
    await tx.delete(memberships).where(and(eq(memberships.workspaceId, actor.workspaceId), eq(memberships.userId, userId)));
  });
  await audit(actor, "Removed a person");
}
async function guardLastOwner(db: Tx, workspaceId: string, userId: string, next: Role | null) {
  // Two owners who demote each other in the same second take turns, so the second one is refused.
  await db.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.id, workspaceId)).for("update");
  const [member] = await db.select().from(memberships).where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.userId, userId)));
  if (!member) throw new Problem("That person is not on the account.", "not_found");
  if (member.role !== "owner" || next === "owner") return;
  const [others] = await db.select({ n: count() }).from(memberships).where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.role, "owner"), ne(memberships.userId, userId)));
  if (!others!.n) throw new Problem("An account needs at least one owner.", "conflict");
}

export async function updateWorkspace(actor: Actor, name: string): Promise<void> {
  await (await database()).update(workspaces).set({ name: z.string().trim().min(1, "Enter a name.").max(80).refine((v) => !leadsAway(v), "Leave web addresses out here. The name stands in invitations.").parse(name) }).where(eq(workspaces.id, actor.workspaceId));
  await audit(actor, "Renamed the account");
}

/** Removes the workspace and everything in it. The encryption key goes with it. */
export async function deleteWorkspace(actor: Actor, confirmName: string): Promise<void> {
  const db = await database();
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  if (!workspace) throw new Problem("The account is already gone.", "not_found");
  if (confirmName.trim() !== workspace.name) throw new Problem("Type the account name exactly as shown.");
  if (workspace.paddleSubscriptionId && (workspace.billingStatus === "active" || workspace.billingStatus === "past_due") && !workspace.cancelsAt) throw new Problem("Cancel the subscription under Plan and payment first, so you are not charged again.", "conflict");
  // Links to a public ballot keep working, but only say that it was removed.
  const paths = await withWorkspace(actor.workspaceId, (tx) => tx.select({ pub: publications.slug, slug: ballots.slug }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(isNotNull(ballots.publishedAt)));
  await db.transaction(async (tx) => {
    if (paths.length) await tx.insert(gone).values(paths.map((p) => ({ path: `${p.pub}/${p.slug}` }))).onConflictDoNothing();
    await tx.delete(workspaces).where(eq(workspaces.id, actor.workspaceId));
  });
  await track("workspace_deleted", { userId: actor.userId });
}

