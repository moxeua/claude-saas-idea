"use server";
import { redirect } from "next/navigation";
import { attempt, type Result } from "@/server/errors";
import { limit } from "@/server/limits";
import type { SetId } from "@/lib/ready";
import { SETS } from "@/lib/ready";
import { saveAdvertisers, settleDoubt } from "@/server/services/advertisers";
import * as ballots from "@/server/services/ballots";
import type { CallState } from "@/lib/calls";
import * as calls from "@/server/services/calls";
import * as count from "@/server/services/count";
import * as looks from "@/server/services/looks";
import * as names from "@/server/services/names";
import { startPractice } from "@/server/services/practice";
import * as selling from "@/server/services/selling";
import { actorOf, mustBeConfirmed, requireContext, requireRole } from "@/server/session";

const text = (d: FormData, key: string) => String(d.get(key) ?? "");
/** The person, and one ballot of theirs. Everything that changes a ballot starts here. */
async function staff(id: string) {
  const c = await requireRole("owner", "editor");
  return { actor: actorOf(c), ...(await ballots.getBallot(c.workspace.id, String(id))) };
}
const anyone = async () => actorOf(await requireContext());
const did = <T,>(run: () => Promise<T>) => attempt(async () => void (await run())) as Promise<Result>;

// ---- Publications and new ballots ----

const publicationOf = (d: FormData) => ({ name: text(d, "name"), place: text(d, "place"), country: text(d, "country"), region: text(d, "region"), timezone: text(d, "timezone"), color: text(d, "color") || undefined, website: text(d, "website"), replyTo: text(d, "replyTo") });
export async function createPublicationAction(_: unknown, d: FormData): Promise<Result<{ id: string; name: string }>> {
  return attempt(async () => {
    const p = await ballots.createPublication(actorOf(await requireRole("owner", "editor")), publicationOf(d));
    return { id: p.id, name: p.name };
  });
}
export async function savePublicationAction(id: string, _: unknown, d: FormData): Promise<Result> {
  return did(async () => ballots.updatePublication(actorOf(await requireRole("owner", "editor")), id, publicationOf(d), d.get("logo")));
}
export async function createBallotAction(input: { publicationId: string; title: string; year: number; set: string; brought?: ballots.TreeGroup[] }): Promise<Result<{ id: string }>> {
  return attempt(async () => {
    const actor = actorOf(await requireRole("owner", "editor"));
    await limit(`ballots:${actor.workspaceId}`, 40, 86_400);
    const ready = Object.hasOwn(SETS, input.set);
    const brought = input.set === "tool" && input.brought;
    const id = await ballots.createBallot(actor, { publicationId: input.publicationId, title: input.title, year: input.year, tree: brought || (ready ? ballots.treeFromSet(input.set as SetId) : []), way: brought ? "tool" : ready ? "ready" : input.set === "paste" ? "paste" : "type" });
    return { id };
  });
}
export async function createPollAction(input: { publicationId: string; question: string; answers: string[]; until: string }): Promise<Result<{ id: string; url: string }>> {
  return attempt(async () => {
    const c = await requireRole("owner", "editor");
    mustBeConfirmed(c);
    await limit(`polls:${c.workspace.id}`, 20, 86_400);
    return ballots.createPoll(actorOf(c), input);
  });
}

// ---- One ballot ----

export async function saveTreeAction(id: string, tree: ballots.TreeGroup[]): Promise<Result> {
  return did(async () => { const s = await staff(id); await ballots.saveTree(s.actor, s.ballot, tree); });
}
export async function saveSetupAction(id: string, input: ballots.SetupInput): Promise<Result> {
  return did(async () => { const s = await staff(id); await ballots.saveSetup(s.actor, s.ballot, s.publication, input); });
}
export async function extendAction(id: string, until: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await ballots.extendVoting(s.actor, s.ballot, s.publication, until); });
}
export async function publishAction(id: string): Promise<Result> {
  return did(async () => {
    const c = await requireContext();
    mustBeConfirmed(c);
    const s = await staff(id);
    await ballots.publishBallot(s.actor, s.ballot, s.publication);
  });
}
export async function deleteDraftAction(id: string): Promise<Result> {
  const r = await did(async () => { const s = await staff(id); await ballots.deleteDraft(s.actor, s.ballot); });
  if (!r.ok) return r;
  redirect("/app");
}
export async function runAgainAction(id: string): Promise<Result<{ id: string }>> {
  return attempt(async () => { const s = await staff(id); return { id: await ballots.runAgain(s.actor, s.ballot) }; });
}
export async function practiceAction(id: string): Promise<Result<{ id: string }>> {
  return attempt(async () => {
    const s = await staff(id);
    await limit(`practice:${s.actor.workspaceId}`, 20, 86_400);
    return { id: await startPractice(s.actor, s.ballot, s.publication) };
  });
}

// ---- Names ----

export async function approveNamesAction(id: string, list: string[]): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.approveNames(s.actor, s.ballot, list); });
}
export async function finalistsAction(id: string): Promise<Result<{ on: number; off: number }>> {
  return attempt(async () => { const s = await staff(id); return names.takeFinalists(s.actor, s.ballot); });
}
export async function addNameAction(id: string, category: string, name: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.addName(s.actor, s.ballot, category, name); });
}
export async function renameNameAction(id: string, nominee: string, name: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.renameName(s.actor, s.ballot, nominee, name); });
}
export async function mergeNamesAction(id: string, into: string, from: string[]): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.mergeNames(s.actor, s.ballot, into, from); });
}
export async function moveNameAction(id: string, nominee: string, category: string, sure: boolean): Promise<Result<{ lost: number }>> {
  return attempt(async () => { const s = await staff(id); return names.moveName(s.actor, s.ballot, nominee, category, sure); });
}
export async function removeNameAction(id: string, nominee: string, reason: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.removeName(s.actor, s.ballot, nominee, reason); });
}
export async function restoreNameAction(id: string, nominee: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.restoreName(s.actor, s.ballot, nominee); });
}
export async function namesReadyAction(id: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await names.namesReady(s.actor, s.ballot); });
}
export async function closeReportAction(report: string): Promise<Result> {
  return did(async () => names.closeReport(actorOf(await requireRole("owner", "editor")), report));
}

// ---- Voters and the count ----

export async function decideAction(id: string, voters: string[], decision: "keep" | "aside" | "undo", reason: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await count.decide(s.actor, s.ballot, voters, decision, reason); });
}
export async function decideHeldAction(id: string, decision: "keep" | "aside", reason: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await count.decideHeld(s.actor, s.ballot, decision === "keep" ? "keep" : "aside", reason); });
}
export async function lookAction(id: string, rise: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await looks.askSecondLook(s.actor, s.ballot, rise); });
}
export async function askFirstsAction(id: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await looks.askFirstPlaces(s.actor, s.ballot); });
}
export async function askRestAction(id: string, look: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await looks.askRest(s.actor, s.ballot, look); });
}
export async function settleRiseAction(id: string, rise: string, outcome: "left" | "aside"): Promise<Result> {
  return did(async () => { const s = await staff(id); await looks.settleLook(s.actor, s.ballot, rise, outcome === "aside" ? "aside" : "left"); });
}
export async function savePaperAction(id: string, votes: Record<string, number>): Promise<Result> {
  return did(async () => { const s = await staff(id); await count.savePaper(s.actor, s.ballot, votes); });
}
export async function advertisersAction(id: string, _: unknown, d: FormData): Promise<Result> {
  return did(async () => { const s = await staff(id); await saveAdvertisers(s.actor, s.ballot, text(d, "names")); });
}
export async function doubtAction(id: string, input: { name: string; advertiser: string; same: boolean }): Promise<Result> {
  return did(async () => { const s = await staff(id); await settleDoubt(s.actor, s.ballot, input); });
}
export async function finishAction(id: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await count.finishCount(s.actor, s.ballot); });
}
export async function publishWinnersAction(id: string): Promise<Result> {
  return did(async () => { const s = await staff(id); await ballots.publishWinners(s.actor, s.ballot, s.publication); });
}

// ---- Selling. The only part that people with the role "seller" can use ----

export async function saveOfferAction(id: string, offer: string | null, input: selling.OfferInput): Promise<Result> {
  return did(async () => { const actor = await anyone(); const { ballot } = await ballots.getBallot(actor.workspaceId, id); await selling.saveOffer(actor, ballot, offer, input); });
}
export async function offerOpenAction(id: string, offer: string, open: boolean): Promise<Result> {
  return did(async () => selling.setOfferOpen(await anyone(), id, offer, open === true));
}
export async function saveCallAction(id: string, key: string, input: { state: CallState; phone: string; note: string }): Promise<Result> {
  return did(async () => { const actor = await anyone(); const { ballot } = await ballots.getBallot(actor.workspaceId, id); await calls.saveCall(actor, ballot, key, input); });
}
export async function acceptShopAction(shop: string, yes: boolean): Promise<Result> {
  return did(async () => selling.acceptShop(await anyone(), shop, yes === true));
}
export async function markPaidAction(order: string): Promise<Result<"paid" | "late" | "again">> {
  return attempt(async () => selling.markPaid(await anyone(), order));
}
export async function cancelOrderAction(order: string): Promise<Result> {
  return did(async () => selling.cancelOrder(await anyone(), order));
}
export async function stripeSecretAction(publication: string, _: unknown, d: FormData): Promise<Result> {
  return did(async () => selling.saveStripeSecret(actorOf(await requireRole("owner")), publication, text(d, "secret")));
}
