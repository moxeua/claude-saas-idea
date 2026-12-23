"use server";
import { redirect } from "next/navigation";
import type { ReportRow } from "@/engine/refusals";
import type { StoredList } from "@/engine/lists";
import type { Lead } from "@/engine/types";
import { attempt, Problem, type Result } from "@/server/errors";
import { limit } from "@/server/limits";
import * as accounts from "@/server/services/accounts";
import * as batches from "@/server/services/batches";
import * as billing from "@/server/services/billing";
import * as campaigns from "@/server/services/campaigns";
import * as deliveries from "@/server/services/deliveries";
import * as workspaces from "@/server/services/workspaces";
import { actorOf, endSession, requireContext, requireRole, requireUser, switchWorkspace } from "@/server/session";

const text = (d: FormData, key: string) => String(d.get(key) ?? "");
const act = async () => actorOf(await requireContext());
const manage = async () => actorOf(await requireRole("owner", "admin"));

// ---- Campaigns ----

export async function createCampaignAction(client: { id: string } | { name: string }, input: campaigns.CampaignInput): Promise<Result<string>> {
  return attempt(async () => campaigns.createCampaign(await act(), client, input));
}
export async function updateCampaignAction(id: string, input: campaigns.CampaignInput): Promise<Result> {
  return attempt(async () => campaigns.updateCampaign(await act(), id, input)) as Promise<Result>;
}
export async function campaignStatusAction(id: string, status: "active" | "finished"): Promise<Result> {
  return attempt(async () => campaigns.setCampaignStatus(await act(), id, status === "active" ? "active" : "finished")) as Promise<Result>;
}
export async function deleteCampaignAction(id: string): Promise<Result> {
  return attempt(async () => campaigns.deleteCampaign(await manage(), id)) as Promise<Result>;
}
export async function saveListAction(target: campaigns.ListTarget, name: string, entries: StoredList, replaceId?: string): Promise<Result<string>> {
  return attempt(async () => campaigns.saveList(await act(), target, name, entries, replaceId));
}
export async function deleteListAction(id: string): Promise<Result> {
  return attempt(async () => campaigns.deleteList(await act(), id)) as Promise<Result>;
}

// ---- Clients ----

export async function createClientAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => void (await campaigns.createClient(await act(), text(d, "name")))) as Promise<Result>;
}
export async function updateClientAction(id: string, input: Parameters<typeof campaigns.updateClient>[2]): Promise<Result> {
  return attempt(async () => campaigns.updateClient(await act(), id, input)) as Promise<Result>;
}
export async function deleteClientAction(id: string): Promise<Result> {
  return attempt(async () => campaigns.deleteClient(await manage(), id)) as Promise<Result>;
}

// ---- Files ----

export async function startFileAction(campaignId: string, fileName: string): Promise<Result<string>> {
  return attempt(async () => {
    const actor = await act();
    await limit(`file:${actor.workspaceId}`, 200, 3600);
    return batches.startBatch(actor, campaignId, fileName);
  });
}
export async function addRowsAction(batchId: string, seq: number, rows: Lead[]): Promise<Result> {
  return attempt(async () => batches.addChunk(await act(), batchId, seq, rows)) as Promise<Result>;
}
export async function runFileAction(batchId: string): Promise<Result<string>> {
  return attempt(async () => (await batches.runBatch(await act(), batchId)).id);
}
export async function recheckFileAction(batchId: string): Promise<Result> {
  return attempt(async () => batches.recheckBatch(await act(), batchId)) as Promise<Result>;
}
export async function deleteFileAction(batchId: string): Promise<Result> {
  return attempt(async () => void (await batches.deleteBatch(await act(), batchId))) as Promise<Result>;
}
export async function editLeadAction(leadId: string, changes: Record<string, string>): Promise<Result> {
  return attempt(async () => batches.editLead(await act(), leadId, changes)) as Promise<Result>;
}
export async function allowLeadsAction(batchId: string, leadIds: string[], note: string): Promise<Result<number>> {
  return attempt(async () => batches.allowLeads(await act(), batchId, leadIds, note));
}
export async function undoAllowAction(leadId: string): Promise<Result> {
  return attempt(async () => batches.undoAllow(await act(), leadId)) as Promise<Result>;
}

// ---- Deliveries and refusals ----

export async function deliverAction(_: Result | null, d: FormData): Promise<Result> {
  let id = "";
  const r = await attempt(async () => {
    const context = await requireContext();
    const channel = text(d, "channel") === "elsewhere" ? "elsewhere" : "link";
    if (channel === "link") await limit(`deliver:${context.workspace.id}`, 40, 3600);
    const made = await deliveries.createDelivery(
      actorOf(context),
      {
        batchId: text(d, "batchId"),
        channel,
        recipients: text(d, "recipients").split(/[\s,;]+/).filter(Boolean),
        message: text(d, "message"),
        passcode: text(d, "passcode").trim(),
        replacements: text(d, "replacements") || 0,
        max: text(d, "max"),
      },
      { email: context.user.email, verified: context.user.emailVerifiedAt !== null },
    );
    id = made.id;
  });
  if (!r.ok) return r;
  redirect(`/app/deliveries/${id}?new=1`);
}
export async function linkAction(id: string, on: boolean): Promise<Result> {
  return attempt(async () => (on ? deliveries.restoreLink(await act(), id) : deliveries.revokeLink(await act(), id))) as Promise<Result>;
}
export async function replacementsAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => deliveries.setReplacements(await act(), text(d, "id"), Number(text(d, "count")))) as Promise<Result>;
}
export async function acceptWaitingAction(id: string): Promise<Result> {
  return attempt(async () => void (await deliveries.acceptWaiting(await act(), id))) as Promise<Result>;
}
export async function importReportAction(campaignId: string, rows: ReportRow[], acceptRest: boolean): Promise<Result<deliveries.ImportResult>> {
  return attempt(async () => deliveries.importReport(await act(), campaignId, rows, acceptRest === true));
}
export async function answerAction(ids: string[], answer: "agreed" | "disputed" | "accepted", note: string): Promise<Result<number>> {
  return attempt(async () => deliveries.answerRefusals(await act(), ids, answer, note));
}

// ---- Workspace ----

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
  return attempt(async () => workspaces.updateWorkspace(await manage(), { name: text(d, "name"), currency: text(d, "currency") as "USD", retentionDays: text(d, "retentionDays") })) as Promise<Result>;
}
export async function inviteAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    const context = await requireRole("owner", "admin");
    if (!context.user.emailVerifiedAt) throw new Problem("Confirm your email address before you invite someone.");
    await limit(`invites:${context.workspace.id}`, 30, 3600);
    await workspaces.inviteMember(actorOf(context), { email: text(d, "email"), role: text(d, "role") });
  }) as Promise<Result>;
}
export async function cancelInviteAction(id: string): Promise<Result> {
  return attempt(async () => workspaces.cancelInvite(await manage(), id)) as Promise<Result>;
}
export async function changeRoleAction(userId: string, role: string): Promise<Result> {
  return attempt(async () => workspaces.changeRole(actorOf(await requireRole("owner")), userId, role as "member")) as Promise<Result>;
}
export async function removeMemberAction(userId: string): Promise<Result> {
  return attempt(async () => workspaces.removeMember(actorOf(await requireRole("owner")), userId)) as Promise<Result>;
}
export async function leaveWorkspaceAction(): Promise<Result> {
  const r = (await attempt(async () => {
    const context = await requireContext();
    await workspaces.removeMember(actorOf(context), context.user.id);
  })) as Result;
  if (!r.ok) return r;
  redirect("/app");
}
export async function createKeyAction(name: string): Promise<Result<string>> {
  return attempt(async () => {
    const context = await requireRole("owner", "admin");
    if (!context.plan.plan.api) throw new Problem("The API is part of the Team and Network plans.", "limit");
    return workspaces.createApiKey(actorOf(context), name);
  });
}
export async function revokeKeyAction(id: string): Promise<Result> {
  return attempt(async () => workspaces.revokeApiKey(await manage(), id)) as Promise<Result>;
}
export async function erasePersonAction(email: string, block: boolean): Promise<Result<{ leads: number; lists: number }>> {
  return attempt(async () => workspaces.erasePerson(await manage(), email, block === true));
}
export async function deleteWorkspaceAction(_: Result | null, d: FormData): Promise<Result> {
  const r = (await attempt(async () => workspaces.deleteWorkspace(actorOf(await requireRole("owner")), text(d, "name")))) as Result;
  if (!r.ok) return r;
  redirect("/app");
}

// ---- Own account ----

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

// ---- Billing ----

export async function checkoutAction(plan: string, interval: string) {
  return attempt(async () => {
    const c = await requireRole("owner");
    if (!c.user.emailVerifiedAt) throw new Problem("Confirm your email address first. Receipts are sent to it.", "forbidden");
    return billing.checkoutFor(actorOf(c), c.user.email, { plan, interval });
  });
}
export async function previewPlanAction(plan: string, interval: string) {
  return attempt(async () => billing.previewPlanChange(actorOf(await requireRole("owner")), { plan, interval }));
}
export async function changePlanAction(plan: string, interval: string): Promise<Result> {
  return attempt(async () => billing.changePlan(actorOf(await requireRole("owner")), { plan, interval })) as Promise<Result>;
}
export async function portalAction() {
  return attempt(async () => billing.portalLinks(actorOf(await requireRole("owner"))));
}
