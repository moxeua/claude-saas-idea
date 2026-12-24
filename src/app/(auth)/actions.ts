"use server";
import { redirect } from "next/navigation";
import { attempt, type Result } from "@/server/errors";
import { caller, giveBack, limit } from "@/server/limits";
import { acceptInvite, logIn, requestReset, resetPassword, sendVerification, signUp } from "@/server/services/accounts";
import { currentUser, endSession, signedInBefore, startSession } from "@/server/session";

const text = (d: FormData, key: string) => String(d.get(key) ?? "");
/** Only paths inside the app, so a link cannot send people to another site after signing in. */
const inside = (path: string) => (/^\/(app|invite)(\/[\w/-]*)?$/.test(path) ? path : "/app");

export async function signUpAction(_: Result | null, d: FormData): Promise<Result> {
  const r = await attempt(async () => {
    await limit(`signup:${await caller()}`, 10, 3600);
    const { userId, workspaceId } = await signUp({ name: text(d, "name"), email: text(d, "email"), password: text(d, "password"), from: text(d, "from") || undefined });
    await startSession(userId, workspaceId);
  });
  if (!r.ok) return r;
  redirect("/app");
}

export async function logInAction(_: Result | null, d: FormData): Promise<Result> {
  const r = await attempt(async () => {
    const email = text(d, "email").trim().toLowerCase();
    // Three counters. The strict one is for one account from one network, so that a stranger elsewhere cannot lock the owner out. The others
    // stop many networks against one account, and one network against many accounts. A right password does not count.
    const from = await caller();
    const counters: [string, number][] = [[`login:${from}:${email}`, 10], [`login-ip:${from}`, 50]];
    if (!(await signedInBefore(email))) counters.push([`login-all:${email}`, 200]);
    for (const [key, most] of counters) await limit(key, most, 900);
    const { userId } = await logIn(email, text(d, "password"));
    for (const [key] of counters) await giveBack(key, 900);
    await startSession(userId, null);
  });
  if (!r.ok) return r;
  redirect(inside(text(d, "next")));
}

export async function logOutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function forgotAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    const email = text(d, "email").trim().toLowerCase();
    await limit(`reset-ip:${await caller()}`, 10, 3600);
    await limit(`reset:${email}`, 4, 3600);
    await requestReset(email);
  }) as Promise<Result>;
}

export async function resetAction(_: Result | null, d: FormData): Promise<Result> {
  const r = await attempt(async () => {
    await limit(`reset-use:${await caller()}`, 20, 3600);
    const { userId } = await resetPassword(text(d, "token"), text(d, "password"));
    await startSession(userId, null);
  });
  if (!r.ok) return r;
  redirect("/app");
}

export async function resendVerificationAction(): Promise<Result> {
  return attempt(async () => {
    const user = await currentUser();
    if (!user) redirect("/login");
    await limit(`verify:${user.id}`, 4, 3600);
    await sendVerification(user.id);
  }) as Promise<Result>;
}

export async function acceptInviteAction(_: Result | null, d: FormData): Promise<Result> {
  const r = await attempt(async () => {
    await limit(`invite:${await caller()}`, 30, 3600);
    const user = await currentUser();
    const token = text(d, "token");
    const joined = await acceptInvite(token, user ? { userId: user.id, email: user.email } : { name: text(d, "name"), password: text(d, "password") });
    if (user) await endSession();
    await startSession(joined.userId, joined.workspaceId);
  });
  if (!r.ok) return r;
  redirect("/app");
}
