import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { MAX_CELL } from "@/engine/files";
import { activeRules } from "@/engine/rules";
import { judgeRefusal, matchReport, readReason, REFUSAL_REASON_KEYS, REFUSAL_REASONS, STANDING_LABELS, type DeliveredLead, type RefusalReason, type ReportRow } from "@/engine/refusals";
import { tidy } from "@/engine/text";
import { longDate, reviewDeadline } from "@/lib/dates";
import { defaultLayout, layoutTable, type LayoutColumn } from "@/lib/layout";
import { entitlement } from "@/lib/plans";
import { many } from "@/lib/words";
import { hashPassword, newToken, sha256, Vault, verifyPassword } from "../crypto";
import { database, type Tx, withWorkspace } from "../db/client";
import { campaigns, clients, deliveries, leads, users, workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { Problem } from "../errors";
import { track } from "../events";
import { emailField } from "./accounts";
import { leadPurpose, recheck, viewLead, type LeadData } from "./batches";
import { campaignLedgers, findCampaign, loadLists, type Campaign } from "./campaigns";
import { ownerEmails } from "./usage";
import { audit, type Actor } from "./workspaces";

export type Delivery = typeof deliveries.$inferSelect;

export const deliverySchema = z.object({
  batchId: z.uuid(),
  channel: z.enum(["link", "elsewhere"]),
  recipients: z.array(emailField).max(5, "Send to at most 5 people."),
  message: z.string().trim().max(1_000, "Keep the message under 1,000 characters."),
  passcode: z.union([z.literal("").transform(() => null), z.null(), z.string().min(6, "Use at least 6 characters for the passcode.").max(60)]),
  replacements: z.coerce.number().int().min(0).max(100_000),
  max: z.union([z.literal("").transform(() => null), z.null(), z.coerce.number().int().min(1, "Deliver at least one lead.")]),
});

const linkFor = (token: string) => `${env().APP_URL}/d/${token}`;

export async function createDelivery(actor: Actor, input: z.input<typeof deliverySchema>, sender: { email: string; verified: boolean }, now = new Date()): Promise<{ id: string; campaignId: string }> {
  const d = deliverySchema.parse(input);
  if (d.channel === "link" && !sender.verified) throw new Problem("Confirm your email address first. Until then you can record deliveries made elsewhere.", "forbidden");
  const [workspace] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  const token = newToken();
  const passcodeHash = d.passcode ? await hashPassword(d.passcode) : null;
  const made = await withWorkspace(actor.workspaceId, async (tx) => {
    // Something may have been delivered since the file was checked, so duplicates and company limits are counted again now.
    await recheck(tx, actor, d.batchId, undefined, now);
    const ready = await tx.select({ id: leads.id, campaignId: leads.campaignId }).from(leads).where(and(eq(leads.batchId, d.batchId), eq(leads.status, "held"), eq(leads.verdict, "pass"), isNotNull(leads.data))).orderBy(asc(leads.rowNo));
    if (!ready.length) throw new Problem("No lead in this file passes, so there is nothing to deliver. Fix or allow some leads first.");
    const chosen = d.max ? ready.slice(0, d.max) : ready;
    if (d.replacements > chosen.length) throw new Problem("There cannot be more replacements than leads in the delivery.");
    const { campaign, client } = (await findCampaign(tx, chosen[0]!.campaignId))!;
    if (d.channel === "link") {
      const [today] = await tx.select({ n: count() }).from(deliveries).where(and(eq(deliveries.channel, "link"), gt(deliveries.deliveredAt, new Date(now.getTime() - 86_400_000))));
      if (today!.n >= 100) throw new Problem("You have sent 100 deliveries in 24 hours. Wait a little, or write to support.", "limit");
    }
    const [last] = await tx.select({ n: sql<number>`coalesce(max(${deliveries.number}), 0)::int` }).from(deliveries).where(eq(deliveries.campaignId, campaign.id));
    const due = reviewDeadline(now, campaign.reviewDays, campaign.reviewDayKind);
    const [row] = await tx
      .insert(deliveries)
      .values({
        workspaceId: actor.workspaceId,
        campaignId: campaign.id,
        number: last!.n + 1,
        channel: d.channel,
        ...(d.channel === "link" ? { tokenHash: sha256(token), tokenSealed: actor.vault.sealJson(token, "delivery-link"), passcodeHash } : {}),
        recipients: d.channel === "link" ? [...new Set(d.recipients)] : [],
        message: d.message,
        leadCount: chosen.length,
        replacementCount: d.replacements,
        deliveredAt: now,
        reviewDueAt: due,
        createdBy: actor.userId,
      })
      .returning();
    for (let i = 0; i < chosen.length; i += 1000) await tx.update(leads).set({ status: "delivered", deliveryId: row!.id }).where(inArray(leads.id, chosen.slice(i, i + 1000).map((c) => c.id)));
    if (d.channel === "link" && d.recipients.length && !client.contactEmails.length) await tx.update(clients).set({ contactEmails: [...new Set(d.recipients)] }).where(eq(clients.id, client.id));
    return { delivery: row!, campaign, due };
  });
  if (d.channel === "link") {
    for (const to of made.delivery.recipients) {
      await sendEmail(to, "delivery", { from: workspace!.name, campaign: made.campaign.name, count: made.delivery.leadCount, due: longDate(made.due), link: linkFor(token), message: d.message, passcode: Boolean(passcodeHash) }, { workspaceId: actor.workspaceId, replyTo: sender.email });
    }
  }
  await audit(actor, "Made a delivery", `${made.campaign.name}, ${many(made.delivery.leadCount, "lead")}`);
  await track("delivery_created", actor, { leads: made.delivery.leadCount, channel: d.channel, replacements: d.replacements });
  return { id: made.delivery.id, campaignId: made.campaign.id };
}

export async function listDeliveries(workspaceId: string, campaignId: string) {
  return withWorkspace(workspaceId, async (tx) => {
    const rows = await tx.select().from(deliveries).where(eq(deliveries.campaignId, campaignId)).orderBy(desc(deliveries.number));
    const counts = await tx.select({ id: leads.deliveryId, status: leads.status, n: count() }).from(leads).where(and(eq(leads.campaignId, campaignId), isNotNull(leads.deliveryId))).groupBy(leads.deliveryId, leads.status);
    const n = (id: string, s: string) => counts.find((c) => c.id === id && c.status === s)?.n ?? 0;
    return rows.map((d) => ({ ...d, accepted: n(d.id, "accepted"), refused: n(d.id, "refused"), waiting: n(d.id, "delivered") }));
  });
}

export async function readDelivery(actor: Actor, id: string) {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const [delivery] = /^[0-9a-f-]{36}$/i.test(id) ? await tx.select().from(deliveries).where(eq(deliveries.id, id)) : [];
    if (!delivery) throw new Problem("Delivery not found.", "not_found");
    const { campaign, client } = (await findCampaign(tx, delivery.campaignId))!;
    const rows = await tx.select().from(leads).where(eq(leads.deliveryId, id)).orderBy(asc(leads.rowNo));
    return { delivery, campaign, client, leads: rows.map((r) => viewLead(actor, r)), link: delivery.tokenSealed && !delivery.revokedAt ? linkFor(actor.vault.openJson<string>(delivery.tokenSealed, "delivery-link")) : null };
  });
}

export async function revokeLink(actor: Actor, id: string): Promise<void> {
  await withWorkspace(actor.workspaceId, (tx) => tx.update(deliveries).set({ revokedAt: new Date() }).where(eq(deliveries.id, id)));
  await audit(actor, "Turned off a client link");
}
export async function restoreLink(actor: Actor, id: string): Promise<void> {
  await withWorkspace(actor.workspaceId, (tx) => tx.update(deliveries).set({ revokedAt: null }).where(eq(deliveries.id, id)));
  await audit(actor, "Turned a client link back on");
}

export async function deliveryFile(actor: Actor, id: string): Promise<{ name: string; headers: string[]; rows: string[][] }> {
  const { delivery, campaign, client, leads: rows } = await readDelivery(actor, id);
  return { name: `${campaign.name} delivery ${delivery.number}`, ...tableFor(rows.flatMap((r) => (r.data ? [r.data.lead] : [])), client.layout, campaign) };
}
function tableFor(list: LeadData["lead"][], layout: LayoutColumn[], campaign: Campaign) {
  if (!list.length) throw new Problem("The lead details were removed when the retention period ended. The counts are still here.", "not_found");
  return layoutTable(list, layout.length ? layout : defaultLayout(list, campaign.spec.questions));
}

// ---- Client page ----

export interface ClientView {
  actor: Actor;
  delivery: Delivery;
  campaign: Campaign;
  clientName: string;
  sellerName: string;
  unbranded: boolean;
  layout: LayoutColumn[];
}

/** Opens a delivery with the link a client received. Returns null for anything that is not a live link. */
export async function openByToken(token: string): Promise<ClientView | null> {
  if (!/^[\w-]{40,50}$/.test(token)) return null;
  const db = await database();
  const [row] = await db
    .select({ delivery: deliveries, campaign: campaigns, client: clients, workspace: workspaces })
    .from(deliveries)
    .innerJoin(campaigns, eq(campaigns.id, deliveries.campaignId))
    .innerJoin(clients, eq(clients.id, campaigns.clientId))
    .innerJoin(workspaces, eq(workspaces.id, deliveries.workspaceId))
    .where(and(eq(deliveries.tokenHash, sha256(token)), isNull(deliveries.revokedAt)));
  if (!row || row.workspace.suspendedAt) return null;
  return {
    actor: { workspaceId: row.workspace.id, vault: new Vault(row.workspace.id, row.workspace.dataKey), userId: null, name: row.client.name },
    delivery: row.delivery,
    campaign: row.campaign,
    clientName: row.client.name,
    sellerName: row.workspace.name,
    unbranded: entitlement(row.workspace).plan.unbranded,
    layout: row.client.layout,
  };
}
export const checkPasscode = (d: Delivery, passcode: string) => (d.passcodeHash ? verifyPassword(passcode, d.passcodeHash) : Promise.resolve(true));

export async function noteOpened(view: ClientView, now = new Date()): Promise<void> {
  const rows = await withWorkspace(view.actor.workspaceId, (tx) => tx.update(deliveries).set({ openedAt: sql`coalesce(${deliveries.openedAt}, ${now.toISOString()}::timestamptz)`, openCount: sql`${deliveries.openCount} + 1` }).where(eq(deliveries.id, view.delivery.id)).returning({ n: deliveries.openCount }));
  if (rows[0]?.n === 1) await track("delivery_opened", { workspaceId: view.actor.workspaceId });
}
export async function noteDownloaded(view: ClientView, now = new Date()): Promise<void> {
  await withWorkspace(view.actor.workspaceId, (tx) => tx.update(deliveries).set({ downloadedAt: sql`coalesce(${deliveries.downloadedAt}, ${now.toISOString()}::timestamptz)` }).where(eq(deliveries.id, view.delivery.id)));
  if (!view.delivery.downloadedAt) await track("delivery_downloaded", { workspaceId: view.actor.workspaceId });
}
export async function clientLeads(view: ClientView) {
  const rows = await withWorkspace(view.actor.workspaceId, (tx) => tx.select().from(leads).where(eq(leads.deliveryId, view.delivery.id)).orderBy(asc(leads.rowNo)));
  return rows.map((r) => viewLead(view.actor, r));
}
export async function clientFile(view: ClientView) {
  const list = (await clientLeads(view)).flatMap((l) => (l.data ? [l.data.lead] : []));
  return { name: `${view.campaign.name} delivery ${view.delivery.number}`, ...tableFor(list, view.layout, view.campaign) };
}

export const reviewSchema = z.object({
  reviewer: z.string().trim().min(1, "Enter your name, so the sender knows who decided.").max(80),
  acceptRest: z.boolean(),
  refusals: z.array(z.object({ leadId: z.uuid(), reason: z.enum(REFUSAL_REASON_KEYS as [RefusalReason, ...RefusalReason[]]), note: z.string().trim().max(500, "Keep notes under 500 characters.").default("") })).max(20_000),
});

export async function submitReview(view: ClientView, input: z.input<typeof reviewSchema>, now = new Date()): Promise<{ accepted: number; refused: number }> {
  const d = reviewSchema.parse(input);
  if (view.delivery.closedAt || view.delivery.reviewDueAt < now) throw new Problem("The review period has ended, so this page no longer takes decisions. Write to the sender instead.", "conflict");
  if (!d.refusals.length && !d.acceptRest) throw new Problem("Refuse at least one lead, or accept the rest.");
  for (const r of d.refusals) if (r.reason === "other" && r.note.length < 3) throw new Problem("Add a note to every lead refused for another reason.");
  const actor = { ...view.actor, name: d.reviewer };
  const result = await withWorkspace(actor.workspaceId, async (tx) => {
    const refused = await refuse(tx, actor, view.campaign, new Map(d.refusals.map((r) => [r.leadId, r])), eq(leads.deliveryId, view.delivery.id), now);
    const accepted = d.acceptRest ? await tx.update(leads).set({ status: "accepted" }).where(and(eq(leads.deliveryId, view.delivery.id), eq(leads.status, "delivered"))).returning({ id: leads.id }) : [];
    await tx.update(deliveries).set({ reviewedAt: now, reviewerName: d.reviewer }).where(eq(deliveries.id, view.delivery.id));
    return { accepted: accepted.length, refused: refused.length, unsupported: refused.filter((r) => r === "not_supported" || r === "outside_spec").length };
  });
  await audit(actor, "Client reviewed a delivery", `${view.campaign.name}: ${result.accepted} accepted, ${result.refused} refused`);
  await track("delivery_reviewed", { workspaceId: actor.workspaceId }, { accepted: result.accepted, refused: result.refused });
  const link = `${env().APP_URL}/app/campaigns/${view.campaign.id}/refusals`;
  const [creator] = view.delivery.createdBy ? await (await database()).select({ email: users.email }).from(users).where(eq(users.id, view.delivery.createdBy)) : [];
  const to = creator ? [creator] : await ownerEmails(actor.workspaceId);
  for (const o of to) await sendEmail(o.email, "reviewed", { client: view.clientName, campaign: view.campaign.name, accepted: result.accepted, refused: result.refused, unsupported: result.unsupported, link }, { workspaceId: actor.workspaceId });
  return result;
}

// ---- Refusals ----

/** Marks delivered leads as refused and judges each reason against the spec. */
async function refuse(tx: Tx, actor: Actor, campaign: Campaign, reasons: Map<string, { reason: RefusalReason; note: string }>, scope: ReturnType<typeof eq>, now: Date) {
  if (!reasons.size) return [];
  const known = await loadLists(tx, actor, campaign);
  const active = activeRules(campaign.spec, { targetAccounts: Boolean(known.targetAccounts), exclusions: known.exclusions.length > 0 });
  const ids = [...reasons.keys()];
  const standings: string[] = [];
  for (let i = 0; i < ids.length; i += 1000) {
    const rows = await tx.select().from(leads).where(and(scope, inArray(leads.id, ids.slice(i, i + 1000)), inArray(leads.status, ["delivered", "accepted"])));
    for (const row of rows) {
      const given = reasons.get(row.id)!;
      const data = row.data ? actor.vault.openJson<LeadData>(row.data, leadPurpose(row.id)) : null;
      const judged = data ? judgeRefusal(given.reason, data, active) : { standing: "cannot_tell" as const, explanation: "The lead details were removed when the retention period ended." };
      standings.push(judged.standing);
      await tx
        .update(leads)
        .set({ status: "refused", refusalReason: given.reason, refusedAt: now, standing: judged.standing, response: "open", respondedAt: null, ...(data ? { data: actor.vault.sealJson({ ...data, refusalNote: given.note, standingNote: judged.explanation } satisfies LeadData, leadPurpose(row.id)) } : {}) })
        .where(eq(leads.id, row.id));
    }
  }
  return standings;
}

const reportSchema = z.array(z.object({ row: z.number().int(), leadId: z.string().max(200), email: z.string().max(300), name: z.string().max(200), company: z.string().max(300), reason: z.string().max(MAX_CELL), status: z.string().max(200) })).min(1, "The report has no rows.").max(20_000);

export interface ImportResult {
  refused: number;
  accepted: number;
  already: number;
  unmatched: { row: number; who: string }[];
}

/** Reads the rejection report a client sent from their own system. */
export async function importReport(actor: Actor, campaignId: string, input: ReportRow[], acceptRest: boolean, now = new Date()): Promise<ImportResult> {
  const report = reportSchema.parse(input);
  const result = await withWorkspace(actor.workspaceId, async (tx) => {
    const found = await findCampaign(tx, campaignId);
    if (!found) throw new Problem("Campaign not found.", "not_found");
    const rows = await tx.select().from(leads).where(and(eq(leads.campaignId, campaignId), inArray(leads.status, ["delivered", "accepted", "refused"]), isNotNull(leads.data)));
    if (!rows.length) throw new Problem("Nothing has been delivered in this campaign yet. Record the delivery first.");
    const status = new Map(rows.map((r) => [r.id, r]));
    const list: DeliveredLead[] = rows.map((r) => {
      const { fields } = actor.vault.openJson<LeadData>(r.data!, leadPurpose(r.id)).lead;
      return { id: r.id, leadId: fields.lead_id ?? "", email: fields.email ?? "", name: fields.full_name ?? [fields.first_name, fields.last_name].filter(Boolean).join(" "), company: fields.company ?? "" };
    });
    const { matched, unmatched } = matchReport(report, list);
    const reasons = new Map<string, { reason: RefusalReason; note: string }>();
    let already = 0;
    const touched = new Set<string>();
    for (const m of matched) {
      const lead = status.get(m.id)!;
      if (lead.deliveryId) touched.add(lead.deliveryId);
      if (lead.status === "refused") already++;
      else reasons.set(m.id, { reason: readReason(m.row.reason || m.row.status), note: tidy(m.row.reason).slice(0, 500) });
    }
    const refused = await refuse(tx, actor, found.campaign, reasons, eq(leads.campaignId, campaignId), now);
    let accepted = 0;
    if (acceptRest && touched.size) {
      const ids = [...touched];
      accepted = (await tx.update(leads).set({ status: "accepted" }).where(and(inArray(leads.deliveryId, ids), eq(leads.status, "delivered"))).returning({ id: leads.id })).length;
      await tx.update(deliveries).set({ reviewedAt: now }).where(and(inArray(deliveries.id, ids), isNull(deliveries.reviewedAt)));
    }
    return { refused: refused.length, accepted, already, unmatched: unmatched.slice(0, 200).map((u) => ({ row: u.row, who: u.email || u.leadId || u.name || "no name" })) };
  });
  await audit(actor, "Imported a rejection report", `${result.refused} refused, ${result.unmatched.length} not found`);
  await track("report_imported", actor, { refused: result.refused, unmatched: result.unmatched.length });
  return result;
}

/** The seller's answer. "accepted" is for refusals the client has withdrawn. */
export async function answerRefusals(actor: Actor, leadIds: string[], answer: "agreed" | "disputed" | "accepted", note: string, now = new Date()): Promise<number> {
  const ids = z.array(z.uuid()).min(1, "Choose at least one lead.").max(5_000).parse(leadIds);
  const choice = z.enum(["agreed", "disputed", "accepted"]).parse(answer);
  const text = z.string().trim().max(500).parse(note);
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    const rows = await tx.select().from(leads).where(and(inArray(leads.id, ids), eq(leads.status, "refused")));
    for (const row of rows) {
      const data = row.data ? { ...actor.vault.openJson<LeadData>(row.data, leadPurpose(row.id)), ...(text ? { responseNote: text } : {}) } : null;
      await tx
        .update(leads)
        .set({ ...(choice === "accepted" ? { status: "accepted" as const, response: null, refusalReason: null, standing: null } : { response: choice }), respondedAt: now, ...(data ? { data: actor.vault.sealJson(data, leadPurpose(row.id)) } : {}) })
        .where(eq(leads.id, row.id));
    }
    return rows.length;
  });
  await audit(actor, choice === "agreed" ? "Agreed to refusals" : choice === "disputed" ? "Disputed refusals" : "Marked refusals as withdrawn", many(n, "lead"));
  await track("refusal_answered", actor, { answer: choice, leads: n });
  return n;
}

export async function listRefusals(actor: Actor, campaignId?: string) {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const rows = await tx
      .select({ lead: leads, campaign: { id: campaigns.id, name: campaigns.name }, client: clients.name, number: deliveries.number })
      .from(leads)
      .innerJoin(campaigns, eq(campaigns.id, leads.campaignId))
      .innerJoin(clients, eq(clients.id, leads.clientId))
      .leftJoin(deliveries, eq(deliveries.id, leads.deliveryId))
      .where(and(eq(leads.status, "refused"), campaignId ? eq(leads.campaignId, campaignId) : undefined))
      .orderBy(sql`case ${leads.response} when 'open' then 0 when 'disputed' then 1 else 2 end`, desc(leads.refusedAt), asc(leads.rowNo))
      .limit(campaignId ? 5_000 : 1_000);
    return rows.map((r) => ({ ...viewLead(actor, r.lead), campaign: r.campaign, client: r.client, deliveryNumber: r.number }));
  });
}

/** Sets how many leads of a delivery replaced earlier ones. */
export async function setReplacements(actor: Actor, deliveryId: string, value: number): Promise<void> {
  const n = z.coerce.number().int().min(0).parse(value);
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [d] = await tx.select().from(deliveries).where(eq(deliveries.id, deliveryId));
    if (!d) throw new Problem("Delivery not found.", "not_found");
    if (n > d.leadCount) throw new Problem(`The delivery has ${d.leadCount} leads.`);
    await tx.update(deliveries).set({ replacementCount: n }).where(eq(deliveries.id, deliveryId));
  });
  await audit(actor, "Changed a replacement count", String(n));
}

/** Everything both sides need to agree on an invoice, as a table. */
export async function statement(actor: Actor, campaignId: string) {
  const data = await withWorkspace(actor.workspaceId, async (tx) => {
    const [found] = await campaignLedgers(tx, campaignId);
    if (!found) throw new Problem("Campaign not found.", "not_found");
    const rows = await tx.select().from(leads).where(and(eq(leads.campaignId, campaignId), isNotNull(leads.deliveryId))).orderBy(asc(leads.createdAt), asc(leads.rowNo));
    return { ...found, rows, sent: await tx.select().from(deliveries).where(eq(deliveries.campaignId, campaignId)).orderBy(asc(deliveries.number)) };
  });
  const number = new Map(data.sent.map((d) => [d.id, d]));
  const status = { held: "", delivered: "Waiting for the client", accepted: "Accepted", refused: "Refused" };
  const answer = { open: "Not answered", agreed: "Agreed, replace", disputed: "Disputed" };
  const headers = ["Delivery", "Delivered on", "Lead ID", "Email", "Company", "Status", "Client's reason", "Client's note", "Compared with the spec", "Our answer", "Our note"];
  const rows = data.rows.map((r) => {
    const v = viewLead(actor, r);
    const d = number.get(r.deliveryId!)!;
    const f = v.data?.lead.fields ?? {};
    const refused = r.status === "refused";
    return [String(d.number), d.deliveredAt.toISOString().slice(0, 10), f.lead_id ?? "", f.email ?? (v.data ? "" : "Removed after the retention period"), f.company ?? "", status[r.status], refused ? (REFUSAL_REASONS[r.refusalReason as RefusalReason]?.label ?? "") : "", refused ? (v.data?.refusalNote ?? "") : "", refused && r.standing ? `${STANDING_LABELS[r.standing]}. ${v.data?.standingNote ?? ""}`.trim() : "", refused && r.response ? answer[r.response] : "", refused ? (v.data?.responseNote ?? "") : ""];
  });
  await track("statement_exported", actor);
  return { name: `${data.campaign.name} statement`, headers, rows, ledger: data.ledger, campaign: data.campaign, client: data.client };
}

// ---- Deadlines ----

/** Ends review periods. Leads nobody refused count as accepted if the campaign says so. */
export async function closeDue(workspaceId: string, now = new Date()): Promise<number> {
  return withWorkspace(workspaceId, async (tx) => {
    const due = await tx.select({ id: deliveries.id, autoAccept: campaigns.autoAccept }).from(deliveries).innerJoin(campaigns, eq(campaigns.id, deliveries.campaignId)).where(and(isNull(deliveries.closedAt), lt(deliveries.reviewDueAt, now)));
    if (!due.length) return 0;
    const auto = due.filter((d) => d.autoAccept).map((d) => d.id);
    if (auto.length) await tx.update(leads).set({ status: "accepted" }).where(and(inArray(leads.deliveryId, auto), eq(leads.status, "delivered")));
    await tx.update(deliveries).set({ closedAt: now }).where(inArray(deliveries.id, due.map((d) => d.id)));
    return due.length;
  });
}

/** Marks leads as accepted when the client said so outside Passmuster. */
export async function acceptWaiting(actor: Actor, deliveryId: string): Promise<number> {
  const n = await withWorkspace(actor.workspaceId, async (tx) => {
    const rows = await tx.update(leads).set({ status: "accepted" }).where(and(eq(leads.deliveryId, deliveryId), eq(leads.status, "delivered"))).returning({ id: leads.id });
    await tx.update(deliveries).set({ reviewedAt: sql`coalesce(${deliveries.reviewedAt}, now())` }).where(eq(deliveries.id, deliveryId));
    return rows.length;
  });
  await audit(actor, "Marked a delivery as accepted", many(n, "lead"));
  return n;
}

