import "server-only";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { TRIAL_DAYS } from "@/lib/plans";
import { longDate } from "@/lib/dates";
import { decoyHash, hashPassword, newDataKey, newToken, sha256, verifyPassword } from "../crypto";
import { database } from "../db/client";
import { authTokens, invites, memberships, sessions, users, workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { Problem } from "../errors";
import { track } from "../events";

export const emailField = z.string().trim().toLowerCase().max(254).email("Enter a full email address, like name@company.com.");
export const passwordField = z.string().min(10, "Use at least 10 characters.").max(200, "Use at most 200 characters.");
const COMMON = new Set(["password12", "password123", "1234567890", "0123456789", "qwertyuiop", "passwordpassword", "letmein1234", "passmuster", "passmuster1", "iloveyou12", "administrator"]);

export function checkPassword(password: string, email: string): void {
  passwordField.parse(password);
  const p = password.toLowerCase();
  if (COMMON.has(p) || /^(.)\1+$/.test(p) || p === email.toLowerCase() || p === email.split("@")[0]!.toLowerCase()) throw new Problem("That password is too easy to guess. Try a short sentence.");
}

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: emailField,
  password: passwordField,
  workspace: z.string().trim().min(1, "Enter your company's name.").max(80),
  referral: z.string().trim().max(20).optional(),
});

export async function signUp(input: z.input<typeof signupSchema>): Promise<{ userId: string; workspaceId: string }> {
  const d = signupSchema.parse(input);
  checkPassword(d.password, d.email);
  const user = await createUser(d.email, d.name, d.password);
  const workspaceId = await createWorkspace(user.id, d.workspace, d.referral);
  await sendVerification(user.id);
  await track("signup_completed", { workspaceId, userId: user.id }, { referred: Boolean(d.referral) });
  return { userId: user.id, workspaceId };
}

async function createUser(email: string, name: string, password: string, verified = false) {
  const db = await database();
  const [user] = await db
    .insert(users)
    .values({ email, name, passwordHash: await hashPassword(password), emailVerifiedAt: verified ? new Date() : null })
    .onConflictDoNothing({ target: users.email })
    .returning();
  if (!user) throw new Problem("There is already an account with this email. Sign in instead.", "conflict");
  return user;
}

const code = () => randomUUID().replace(/-/g, "").slice(0, 10);

export async function createWorkspace(userId: string, name: string, referral?: string): Promise<string> {
  const db = await database();
  const id = randomUUID();
  const [referrer] = referral ? await db.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.referralCode, referral.toLowerCase())) : [];
  const [owned] = await db.select({ n: sql<number>`count(*)::int` }).from(memberships).where(and(eq(memberships.userId, userId), eq(memberships.role, "owner")));
  await db.transaction(async (tx) => {
    await tx.insert(workspaces).values({
      id,
      name: z.string().trim().min(1, "Enter a name.").max(80).parse(name),
      dataKey: newDataKey(id),
      referralCode: code(),
      referredBy: referrer?.id ?? null,
      // One trial per person, not one per workspace.
      trialEndsAt: owned!.n === 0 ? new Date(Date.now() + TRIAL_DAYS * 86_400_000) : null,
    });
    await tx.insert(memberships).values({ workspaceId: id, userId, role: "owner" });
  });
  return id;
}

export async function sendVerification(userId: string): Promise<void> {
  const db = await database();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user || user.emailVerifiedAt) return;
  const token = newToken();
  await db.insert(authTokens).values({ id: sha256(token), kind: "verify", userId, expiresAt: new Date(Date.now() + 86_400_000) });
  await sendEmail(user.email, "verify", { name: user.name, token });
}

export async function verifyEmail(token: string): Promise<{ userId: string } | null> {
  const db = await database();
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.id, sha256(token)), eq(authTokens.kind, "verify"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())))
    .returning();
  if (!row) return null;
  const [user] = await db.update(users).set({ emailVerifiedAt: new Date() }).where(and(eq(users.id, row.userId), isNull(users.emailVerifiedAt))).returning();
  if (user) {
    const [w] = await db.select({ id: workspaces.id, trialEndsAt: workspaces.trialEndsAt }).from(memberships).innerJoin(workspaces, eq(workspaces.id, memberships.workspaceId)).where(and(eq(memberships.userId, user.id), eq(memberships.role, "owner"))).limit(1);
    await track("email_verified", { userId: user.id, workspaceId: w?.id });
    if (w?.trialEndsAt) await sendEmail(user.email, "welcome", { name: user.name, trialEnds: longDate(w.trialEndsAt) }, { workspaceId: w.id, dedupeKey: `welcome:${user.id}` });
  }
  return { userId: row.userId };
}

export async function logIn(email: string, password: string): Promise<{ userId: string }> {
  const db = await database();
  const [user] = await db.select().from(users).where(eq(users.email, emailField.parse(email)));
  const good = await verifyPassword(password.slice(0, 200), user?.passwordHash ?? (await decoyHash()));
  if (!user || !good) throw new Problem("The email or password is not right.");
  await track("login_completed", { userId: user.id });
  return { userId: user.id };
}

/** Says nothing about whether the address has an account. */
export async function requestReset(email: string): Promise<void> {
  const db = await database();
  const [user] = await db.select().from(users).where(eq(users.email, emailField.parse(email)));
  if (!user) return;
  const token = newToken();
  await db.insert(authTokens).values({ id: sha256(token), kind: "reset", userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) });
  await sendEmail(user.email, "reset", { token });
}

export async function resetPassword(token: string, password: string): Promise<{ userId: string }> {
  const db = await database();
  const id = sha256(token);
  const [row] = await db.select({ userId: authTokens.userId, email: users.email }).from(authTokens).innerJoin(users, eq(users.id, authTokens.userId)).where(and(eq(authTokens.id, id), eq(authTokens.kind, "reset"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())));
  if (!row) throw new Problem("This link has expired or was already used. Ask for a new one.");
  checkPassword(password, row.email);
  const hash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const used = await tx.update(authTokens).set({ usedAt: new Date() }).where(and(eq(authTokens.id, id), isNull(authTokens.usedAt))).returning({ id: authTokens.id });
    if (!used.length) throw new Problem("This link has expired or was already used. Ask for a new one.");
    // Reading the email proves the address, so it counts as confirmed.
    await tx.update(users).set({ passwordHash: hash, emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())` }).where(eq(users.id, row.userId));
    await tx.update(authTokens).set({ usedAt: new Date() }).where(and(eq(authTokens.userId, row.userId), eq(authTokens.kind, "reset"), isNull(authTokens.usedAt)));
    await tx.delete(sessions).where(eq(sessions.userId, row.userId));
  });
  await sendEmail(row.email, "passwordChanged", { when: longDate(new Date()) });
  return { userId: row.userId };
}

export async function updateProfile(userId: string, input: { name: string; tips: boolean }): Promise<void> {
  await (await database())
    .update(users)
    .set({ name: signupSchema.shape.name.parse(input.name), tipsOptOut: !input.tips })
    .where(eq(users.id, userId));
}

export async function changePassword(userId: string, sessionId: string, current: string, next: string): Promise<void> {
  const db = await database();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user || !(await verifyPassword(current, user.passwordHash))) throw new Problem("The current password is not right.");
  checkPassword(next, user.email);
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, userId));
  await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, sessionId)));
  await sendEmail(user.email, "passwordChanged", { when: longDate(new Date()) });
}

export async function findInvite(token: string) {
  const db = await database();
  const [row] = await db
    .select({ id: invites.id, email: invites.email, role: invites.role, workspaceId: invites.workspaceId, workspace: workspaces.name })
    .from(invites)
    .innerJoin(workspaces, eq(workspaces.id, invites.workspaceId))
    .where(and(eq(invites.tokenHash, sha256(token)), isNull(invites.acceptedAt), gt(invites.expiresAt, new Date())));
  if (!row) return null;
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, row.email));
  return { ...row, hasAccount: Boolean(user) };
}

/** The invite was read from the invited mailbox, so the new account's address counts as confirmed. */
export async function acceptInvite(token: string, person: { userId: string; email: string } | { name: string; password: string }): Promise<{ userId: string; workspaceId: string }> {
  const invite = await findInvite(token);
  if (!invite) throw new Problem("This invitation has expired or was already used. Ask for a new one.");
  let userId: string;
  if ("userId" in person) {
    if (person.email !== invite.email) throw new Problem(`This invitation is for ${invite.email}. Sign in with that address.`, "forbidden");
    userId = person.userId;
  } else {
    if (invite.hasAccount) throw new Problem("There is already an account with this email. Sign in, then open the invitation again.", "conflict");
    checkPassword(person.password, invite.email);
    userId = (await createUser(invite.email, z.string().trim().min(1, "Enter your name.").max(80).parse(person.name), person.password, true)).id;
  }
  const db = await database();
  await db.transaction(async (tx) => {
    await tx.insert(memberships).values({ workspaceId: invite.workspaceId, userId, role: invite.role }).onConflictDoNothing();
    await tx.update(invites).set({ acceptedAt: new Date() }).where(eq(invites.id, invite.id));
  });
  await track("member_joined", { workspaceId: invite.workspaceId, userId });
  return { userId, workspaceId: invite.workspaceId };
}

export async function deleteAccount(userId: string, password: string): Promise<void> {
  const db = await database();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new Problem("The password is not right.");
  const owned = await db.select({ id: workspaces.id, name: workspaces.name }).from(memberships).innerJoin(workspaces, eq(workspaces.id, memberships.workspaceId)).where(and(eq(memberships.userId, userId), eq(memberships.role, "owner")));
  for (const w of owned) {
    const [other] = await db.select({ n: sql<number>`count(*)::int` }).from(memberships).where(and(eq(memberships.workspaceId, w.id), eq(memberships.role, "owner"), ne(memberships.userId, userId)));
    if (!other!.n) throw new Problem(`You are the only owner of ${w.name}. Delete that workspace or make someone else an owner first.`, "conflict");
  }
  await db.delete(users).where(eq(users.id, userId));
  await track("account_deleted");
}
