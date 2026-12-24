"use server";
import { redirect } from "next/navigation";
import { attempt, Problem, type Result } from "@/server/errors";
import { limit } from "@/server/limits";
import * as accounts from "@/server/services/accounts";
import * as billing from "@/server/services/billing";
import { eraseVoter } from "@/server/services/exports";
import * as workspaces from "@/server/services/workspaces";
import { actorOf, endSession, requireContext, requireRole, requireUser, switchWorkspace } from "@/server/session";

const text = (d: FormData, key: string) => String(d.get(key) ?? "");
const owner = async () => actorOf(await requireRole("owner"));

// ---- The account ----

export async function newWorkspaceAction(_: Result | null, d: FormData): Promise<Result> {
  const r = await attempt(async () => {
    const user = await requireUser();
    await limit(`workspace:${user.id}`, 5, 86_400);
    const id = await accounts.createWorkspace(user.id, text(d, "name"));
    await switchWorkspace(user, id);
  });
  if (!r.ok) return r;
  redirect("/app");
}
export async function switchWorkspaceAction(d: FormData): Promise<void> {
  await switchWorkspace(await requireUser(), text(d, "id"));
  redirect("/app");
}
export async function saveWorkspaceAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => workspaces.updateWorkspace(await owner(), text(d, "name"))) as Promise<Result>;
}
export async function inviteAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    const context = await requireRole("owner");
    if (!context.user.emailVerifiedAt) throw new Problem("Confirm your email address before you invite someone.");
    await limit(`invites:${context.workspace.id}`, 30, 3600);
    await workspaces.inviteMember(actorOf(context), { email: text(d, "email"), role: text(d, "role") });
  }) as Promise<Result>;
}
export async function cancelInviteAction(id: string): Promise<Result> {
  return attempt(async () => workspaces.cancelInvite(await owner(), id)) as Promise<Result>;
}
export async function changeRoleAction(userId: string, role: string): Promise<Result> {
  return attempt(async () => workspaces.changeRole(await owner(), userId, role as "editor")) as Promise<Result>;
}
export async function removeMemberAction(userId: string): Promise<Result> {
  return attempt(async () => workspaces.removeMember(await owner(), userId)) as Promise<Result>;
}
export async function leaveWorkspaceAction(): Promise<Result> {
  const r = (await attempt(async () => {
    const context = await requireContext();
    await workspaces.removeMember(actorOf(context), context.user.id);
  })) as Result;
  if (!r.ok) return r;
  redirect("/app");
}
export async function eraseVoterAction(_: Result | null, d: FormData): Promise<Result<{ ballots: number }>> {
  return attempt(async () => eraseVoter(actorOf(await requireRole("owner", "editor")), text(d, "email")));
}
export async function deleteWorkspaceAction(_: Result | null, d: FormData): Promise<Result> {
  const r = (await attempt(async () => workspaces.deleteWorkspace(await owner(), text(d, "name")))) as Result;
  if (!r.ok) return r;
  redirect("/app");
}

// ---- Yourself ----

export async function saveProfileAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => accounts.updateProfile((await requireUser()).id, { name: text(d, "name"), tips: d.get("tips") === "on" })) as Promise<Result>;
}
export async function changePasswordAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    const user = await requireUser();
    await limit(`password:${user.id}`, 10, 900);
    await accounts.changePassword(user.id, user.sessionId, text(d, "current"), text(d, "next"));
  }) as Promise<Result>;
}
export async function signOutOthersAction(): Promise<Result> {
  return attempt(async () => {
    const user = await requireUser();
    await accounts.endOtherSessions(user.id, user.sessionId);
  }) as Promise<Result>;
}
export async function deleteAccountAction(_: Result | null, d: FormData): Promise<Result> {
  const r = (await attempt(async () => {
    const user = await requireUser();
    await limit(`password:${user.id}`, 10, 900);
    await accounts.deleteAccount(user.id, text(d, "password"));
    await endSession();
  })) as Result;
  if (!r.ok) return r;
  redirect("/");
}

// ---- Plan and payment ----

export async function checkoutAction(plan: string, interval: string) {
  return attempt(async () => {
    const c = await requireRole("owner");
    if (!c.user.emailVerifiedAt) throw new Problem("Confirm your email address first. Receipts are sent to it.", "forbidden");
    return billing.checkoutFor(actorOf(c), c.user.email, { plan, interval });
  });
}
export async function previewPlanAction(plan: string, interval: string) {
  return attempt(async () => billing.previewPlanChange(await owner(), { plan, interval }));
}
export async function changePlanAction(plan: string, interval: string): Promise<Result> {
  return attempt(async () => billing.changePlan(await owner(), { plan, interval })) as Promise<Result>;
}
export async function portalAction() {
  return attempt(async () => billing.portalLinks(await owner()));
}
export async function refundAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    const c = await requireRole("owner");
    await billing.askRefund(actorOf(c), c.user.email, text(d, "reason"));
  }) as Promise<Result>;
}
