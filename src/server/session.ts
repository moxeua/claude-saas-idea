import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { createHmac } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { entitlement, type Entitlement } from "@/lib/plans";
import { newToken, sha256, Vault } from "./crypto";
import { database } from "./db/client";
import { memberships, sessions, users, workspaces, type Role } from "./db/schema";
import { env, isAdminEmail } from "./env";
import { Problem } from "./errors";

const DAYS = 30;
const cookieName = () => (env().APP_URL.startsWith("https://") ? "__Host-fr_session" : "fr_session");

export async function startSession(userId: string, workspaceId: string | null): Promise<void> {
  const token = newToken();
  const db = await database();
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.insert(sessions).values({ id: sha256(token), userId, workspaceId, expiresAt, userAgent: ((await headers()).get("user-agent") ?? "").slice(0, 200) });
  (await cookies()).set(cookieName(), token, { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/", expires: expiresAt });
  await rememberBrowser(userId);
}

/** A browser that has signed in to an account before. Strangers who type wrong passwords all day cannot lock it out. */
const browserMark = (email: string) => createHmac("sha256", `browser:${env().DATA_KEY ?? "dev"}`).update(email).digest("base64url");
export const signedInBefore = async (email: string) => (await cookies()).get("fr_browser")?.value === browserMark(email);
async function rememberBrowser(userId: string): Promise<void> {
  const [u] = await (await database()).select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (u) (await cookies()).set("fr_browser", browserMark(u.email), { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/login", maxAge: 400 * 86_400 });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  if (token) await (await database()).delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.set(cookieName(), "", { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/", maxAge: 0 });
}

export type User = Pick<typeof users.$inferSelect, "id" | "email" | "name" | "emailVerifiedAt" | "createdAt" | "tipsOptOut"> & { sessionId: string; sessionWorkspaceId: string | null };

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(cookieName())?.value;
  if (!token) return null;
  const db = await database();
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, emailVerifiedAt: users.emailVerifiedAt, createdAt: users.createdAt, tipsOptOut: users.tipsOptOut, lastSeenAt: users.lastSeenAt, sessionId: sessions.id, sessionWorkspaceId: sessions.workspaceId })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())));
  if (!row) return null;
  if (Date.now() - row.lastSeenAt.getTime() > 3_600_000) await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, row.id));
  const { lastSeenAt: _, ...user } = row;
  return user;
});

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) {
    const path = (await headers()).get("x-path") ?? "";
    redirect(path.startsWith("/app/") ? `/login?next=${encodeURIComponent(path)}` : "/login");
  }
  return user;
}

export interface Context {
  user: User;
  workspace: typeof workspaces.$inferSelect;
  role: Role;
  plan: Entitlement;
  vault: Vault;
  actor: string;
}

export const listWorkspaces = cache(async (userId: string) => {
  const db = await database();
  return db.select({ id: workspaces.id, name: workspaces.name, role: memberships.role }).from(memberships).innerJoin(workspaces, eq(workspaces.id, memberships.workspaceId)).where(eq(memberships.userId, userId)).orderBy(workspaces.createdAt);
});

/** The signed-in person, their workspace and what they may do in it. */
export const requireContext = cache(async (): Promise<Context> => {
  const user = await requireUser();
  const mine = await listWorkspaces(user.id);
  if (!mine.length) redirect("/app/new-workspace");
  const chosen = mine.find((w) => w.id === user.sessionWorkspaceId) ?? mine[0]!;
  const db = await database();
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, chosen.id));
  if (!workspace) redirect("/app/new-workspace");
  if (workspace.suspendedAt) redirect("/suspended");
  return { user, workspace, role: chosen.role, plan: entitlement(workspace), vault: new Vault(workspace.id, workspace.dataKey), actor: user.name || user.email };
});

/** What the services need, taken from the signed-in context. */
export const actorOf = (c: Context) => ({ workspaceId: c.workspace.id, vault: c.vault, userId: c.user.id, name: c.actor, role: c.role });

export async function requireRole(...roles: Role[]): Promise<Context> {
  const context = await requireContext();
  if (!roles.includes(context.role)) throw new Problem("Your role does not allow this. Ask the owner of the account.", "forbidden");
  return context;
}

/** Whatever sends mail to strangers under our name needs an account whose own address is confirmed. */
export function mustBeConfirmed(c: Context): void {
  if (!c.user.emailVerifiedAt) throw new Problem("Confirm your email address first. The link is in your inbox.", "forbidden");
}

/** Admin pages do not exist for anyone who is not on the list. */
export async function requireAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user || !user.emailVerifiedAt || !isAdminEmail(user.email)) notFound();
  return user;
}

export async function switchWorkspace(user: User, workspaceId: string): Promise<void> {
  const mine = await listWorkspaces(user.id);
  if (!mine.some((w) => w.id === workspaceId)) throw new Problem("You are not a member of that workspace.", "forbidden");
  await (await database()).update(sessions).set({ workspaceId }).where(eq(sessions.id, user.sessionId));
}
