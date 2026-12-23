import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { checkLeads } from "@/engine/check";
import { MAX_CELL, MAX_ROWS } from "@/engine/files";
import { tidy } from "@/engine/text";
import { many } from "@/lib/words";
import { FIELD_LABELS, FIELDS, RULE_LABELS, RULES, type CheckedLead, type FieldKey, type Finding, type Fix, type Lead, type PastLead, type RuleCode } from "@/engine/types";
import { type Tx, withWorkspace } from "../db/client";
import { batchChunks, batches, deliveries, leads, type LeadStatus } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { findCampaign, loadLists, type Campaign } from "./campaigns";
import { noteActivation } from "./referrals";
import { noteBlocked, OverLimit, planLimit, spend, warnAboutUsage } from "./usage";
import { audit, type Actor } from "./workspaces";

export type Batch = typeof batches.$inferSelect;
type LeadRow = typeof leads.$inferSelect;

/** The encrypted part of a stored lead. */
export interface LeadData {
  lead: Lead;
  findings: Finding[];
  allowed: Finding[];
  fixes: Fix[];
  title: CheckedLead["title"];
  allowNote?: string;
  allowedBy?: string;
  refusalNote?: string;
  standingNote?: string;
  responseNote?: string;
}
export const leadPurpose = (id: string) => `lead:${id}`;

const text = z.string().max(MAX_CELL);
export const leadSchema = z.object({
  row: z.number().int().min(1).max(1_000_000),
  fields: z.partialRecord(z.enum(FIELDS), text),
  answers: z.record(z.string().max(40), text).refine((r) => Object.keys(r).length <= 20),
  extra: z.record(z.string().max(MAX_CELL), text).refine((r) => Object.keys(r).length <= 200),
});

let disposable: Set<string> | undefined;
export function disposableDomains(): Set<string> {
  disposable ??= new Set(readFileSync(join(process.cwd(), "public/data/disposable-domains.txt"), "utf8").split("\n"));
  return disposable;
}

export async function startBatch(actor: Actor, campaignId: string, fileName: string, source: "upload" | "api" = "upload"): Promise<string> {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const found = await findCampaign(tx, campaignId);
    if (!found) throw new Problem("Campaign not found.", "not_found");
    if (found.campaign.status !== "active") throw new Problem("This campaign is finished. Reopen it to check another file.", "conflict");
    // Uploads that were abandoned hold personal data for nothing.
    await tx.delete(batches).where(and(eq(batches.campaignId, campaignId), eq(batches.status, "uploading"), sql`${batches.createdAt} < now() - interval '1 hour'`));
    const [row] = await tx.insert(batches).values({ workspaceId: actor.workspaceId, campaignId, fileName: tidy(fileName).slice(0, 200) || "Leads", source, createdBy: actor.userId }).returning({ id: batches.id });
    return row!.id;
  });
}

export async function addChunk(actor: Actor, batchId: string, seq: number, input: unknown): Promise<void> {
  const part = z.array(leadSchema).min(1).max(2_000).parse(input);
  const order = z.number().int().min(0).max(200).parse(seq);
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [batch] = await tx.select({ status: batches.status, rows: batches.rowCount }).from(batches).where(eq(batches.id, batchId)).for("update");
    if (!batch || batch.status !== "uploading") throw new Problem("This upload has ended. Choose the file again.", "conflict");
    if (batch.rows + part.length > MAX_ROWS) throw new Problem(`A file can have up to ${MAX_ROWS.toLocaleString("en-US")} leads.`);
    const added = await tx.insert(batchChunks).values({ workspaceId: actor.workspaceId, batchId, seq: order, payload: actor.vault.sealJson(part, `chunk:${batchId}:${order}`) }).onConflictDoNothing().returning({ seq: batchChunks.seq });
    if (added.length) await tx.update(batches).set({ rowCount: sql`${batches.rowCount} + ${part.length}` }).where(eq(batches.id, batchId));
  });
}

/** Checks the uploaded rows and stores the result. Counts each person once per campaign. */
export async function runBatch(actor: Actor, batchId: string, now = new Date()): Promise<Batch> {
  const plan = await planLimit(actor.workspaceId);
  if (plan.suspended) throw new Problem("This workspace is suspended. Write to support.", "forbidden");
  let used = 0;
  let batch: Batch;
  try {
    batch = await withWorkspace(actor.workspaceId, async (tx) => {
      const [row] = await tx.select().from(batches).where(eq(batches.id, batchId)).for("update");
      if (!row) throw new Problem("File not found.", "not_found");
      if (row.status === "checked") return row;
      const chunks = await tx.select().from(batchChunks).where(eq(batchChunks.batchId, batchId)).orderBy(asc(batchChunks.seq));
      const input = chunks.flatMap((c) => actor.vault.openJson<Lead[]>(c.payload, `chunk:${batchId}:${c.seq}`));
      if (!input.length) throw new Problem("The upload has no leads in it. Choose the file again.");
      const { campaign } = (await findCampaign(tx, row.campaignId))!;
      const result = checkLeads(input, { ...(await context(tx, actor, campaign, now)), now });

      used = await countNew(tx, actor, campaign, result.leads, plan, now);
      await insertLeads(tx, actor, campaign, batchId, result.leads);
      await tx.delete(batchChunks).where(eq(batchChunks.batchId, batchId));
      const [done] = await tx.update(batches).set({ status: "checked", checkedAt: now, rowCount: result.leads.length, passed: result.summary.pass, toCheck: result.summary.check, failed: result.summary.fail }).where(eq(batches.id, batchId)).returning();
      return done!;
    });
  } catch (e) {
    if (e instanceof OverLimit) await noteBlocked(actor.workspaceId, plan, now);
    throw e;
  }
  if (batch.source === "upload") await audit(actor, "Checked a file", `${batch.fileName}, ${many(batch.rowCount, "lead")}`);
  await track("file_checked", actor, { leads: batch.rowCount, passed: batch.passed, failed: batch.failed, source: batch.source });
  if (used) await warnAboutUsage(actor.workspaceId, used, plan, now);
  await noteActivation(actor.workspaceId, now);
  return batch;
}

/** Adds people who are new in this campaign to the month's count. */
async function countNew(tx: Tx, actor: Actor, campaign: Campaign, checked: CheckedLead[], plan: { limit: number; planName: string }, now: Date): Promise<number> {
  const known = new Set((await tx.selectDistinct({ e: leads.emailFp, p: leads.personFp }).from(leads).where(eq(leads.campaignId, campaign.id))).flatMap((r) => [r.e, r.p]));
  const fresh = new Set<string>();
  let anonymous = 0;
  for (const l of checked) {
    const key = l.keys.email ?? l.keys.person;
    if (!key) anonymous++;
    else if (!known.has(key)) fresh.add(key);
  }
  return (await spend(tx, actor.workspaceId, fresh.size + anonymous, plan, now)).after;
}
async function insertLeads(tx: Tx, actor: Actor, campaign: Campaign, batchId: string, checked: CheckedLead[]): Promise<void> {
  const rows = checked.map((l) => {
    const id = crypto.randomUUID();
    return { id, workspaceId: actor.workspaceId, campaignId: campaign.id, clientId: campaign.clientId, batchId, rowNo: l.row, ...columnsFor(l), data: actor.vault.sealJson(dataFor(l), leadPurpose(id)) };
  });
  for (let i = 0; i < rows.length; i += 500) await tx.insert(leads).values(rows.slice(i, i + 500));
}

export const API_MAX_LEADS = 500;
/**
 * Checks leads that arrive through the API. They are collected in one file per name,
 * so leads that come in one by one do not fill the campaign with files.
 */
export async function checkFromApi(actor: Actor, campaignId: string, fileName: string, input: unknown, now = new Date()): Promise<{ batchId: string; leads: LeadView[] }> {
  const sent = z.array(leadSchema.omit({ row: true })).min(1, "Send at least one lead.").max(API_MAX_LEADS, `Send up to ${API_MAX_LEADS} leads at a time.`).parse(input);
  const name = tidy(fileName).slice(0, 200) || "API";
  const plan = await planLimit(actor.workspaceId);
  let used = 0;
  let result: { batchId: string; leads: LeadView[] };
  try {
    result = await withWorkspace(actor.workspaceId, async (tx) => {
      const found = await findCampaign(tx, campaignId);
      if (!found) throw new Problem("Campaign not found.", "not_found");
      const { campaign } = found;
      if (campaign.status !== "active") throw new Problem("This campaign is finished. Reopen it to check more leads.", "conflict");
      // One caller at a time per campaign, so two requests cannot both start the file.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${campaign.id}, 0))`);
      const [open] = await tx.select().from(batches).where(and(eq(batches.campaignId, campaign.id), eq(batches.source, "api"), eq(batches.fileName, name))).orderBy(desc(batches.createdAt)).limit(1);
      const batchId = open?.id ?? (await tx.insert(batches).values({ workspaceId: actor.workspaceId, campaignId: campaign.id, fileName: name, source: "api", status: "checked", checkedAt: now, createdBy: actor.userId }).returning({ id: batches.id }))[0]!.id;
      const [last] = await tx.select({ n: sql<number>`coalesce(max(${leads.rowNo}), 0)::int` }).from(leads).where(eq(leads.batchId, batchId));
      if (last!.n + sent.length > MAX_ROWS) throw new Problem(`A file can have up to ${MAX_ROWS.toLocaleString("en-US")} leads. Send a new file name.`, "limit");
      const rows: Lead[] = sent.map((l, i) => ({ ...l, row: last!.n + i + 1 }));
      const checked = checkLeads(rows, { ...(await context(tx, actor, campaign, now)), now });
      used = await countNew(tx, actor, campaign, checked.leads, plan, now);
      await insertLeads(tx, actor, campaign, batchId, checked.leads);
      // Compares the new leads with the ones that arrived earlier in the same file.
      if (last!.n) await recheck(tx, actor, batchId, undefined, now);
      else await refreshCounts(tx, batchId);
      await tx.update(batches).set({ checkedAt: now }).where(eq(batches.id, batchId));
      const stored = await tx.select().from(leads).where(and(eq(leads.batchId, batchId), sql`${leads.rowNo} > ${last!.n}`)).orderBy(asc(leads.rowNo));
      return { batchId, leads: stored.map((r) => viewLead(actor, r)) };
    });
  } catch (e) {
    if (e instanceof OverLimit) await noteBlocked(actor.workspaceId, plan, now);
    throw e;
  }
  await track("api_check", actor, { leads: sent.length });
  if (used) await warnAboutUsage(actor.workspaceId, used, plan, now);
  await noteActivation(actor.workspaceId, now);
  return result;
}

function dataFor(l: CheckedLead, before?: LeadData): LeadData {
  const { lead, findings, allowed, fixes, title } = l;
  return { ...before, lead, findings, allowed, fixes: [...(before?.fixes ?? []), ...fixes], title };
}
function columnsFor(l: CheckedLead) {
  return { emailFp: l.keys.email, domainFp: l.keys.domain, companyFp: l.keys.company, personFp: l.keys.person, verdict: l.verdict, rules: [...new Set(l.findings.map((f) => f.rule))], allowedRules: [...new Set(l.allowed.map((f) => f.rule))] };
}

async function context(tx: Tx, actor: Actor, campaign: Campaign, now: Date) {
  const { spec } = campaign;
  const scope = spec.duplicateScope === "client" ? eq(leads.clientId, campaign.clientId) : eq(leads.campaignId, campaign.id);
  const past = await tx
    .select({ email: leads.emailFp, domain: leads.domainFp, company: leads.companyFp, person: leads.personFp, status: leads.status, response: leads.response, campaignId: leads.campaignId, at: deliveries.deliveredAt })
    .from(leads)
    .innerJoin(deliveries, eq(deliveries.id, leads.deliveryId))
    .where(and(scope, ne(leads.status, "held")));
  const history: PastLead[] = past.map((p) => ({
    keys: { email: p.email, domain: p.domain, company: p.company, person: p.person },
    deliveredAt: p.at ?? now,
    // The company limit is per campaign, and a refused lead frees its place unless the seller disputes it.
    counts: p.campaignId === campaign.id && !(p.status === "refused" && p.response !== "disputed"),
  }));
  return { spec, history, fingerprint: actor.vault.fingerprint, disposableDomains: disposableDomains(), ...(await loadLists(tx, actor, campaign)) };
}

/** Runs the check again on leads that have not been delivered, after a fix, a decision or a change to the spec. */
export async function recheck(tx: Tx, actor: Actor, batchId: string, change?: (id: string, data: LeadData, row: LeadRow) => { data: LeadData; allowedRules: RuleCode[] } | null, now = new Date()): Promise<void> {
  const [batch] = await tx.select().from(batches).where(eq(batches.id, batchId)).for("update");
  if (!batch) throw new Problem("File not found.", "not_found");
  const { campaign } = (await findCampaign(tx, batch.campaignId))!;
  const rows = await tx.select().from(leads).where(and(eq(leads.batchId, batchId), eq(leads.status, "held"), isNotNull(leads.data))).orderBy(asc(leads.rowNo));
  const before = new Map<number, { row: LeadRow; data: LeadData; touched: boolean }>();
  const allowances = new Map<number, { rules: RuleCode[]; note: string }>();
  for (const row of rows) {
    let data = actor.vault.openJson<LeadData>(row.data!, leadPurpose(row.id));
    let allowed = row.allowedRules;
    const changed = change?.(row.id, data, row);
    if (changed) ({ data, allowedRules: allowed } = changed);
    before.set(row.rowNo, { row: { ...row, allowedRules: allowed }, data, touched: Boolean(changed) });
    if (allowed.length) allowances.set(row.rowNo, { rules: allowed, note: data.allowNote ?? "" });
  }
  const result = checkLeads([...before.values()].map((b) => b.data.lead), { ...(await context(tx, actor, campaign, now)), allowances, now });
  for (const l of result.leads) {
    const old = before.get(l.row)!;
    const next = columnsFor(l);
    // Keep a decision even when the rule does not apply right now, so it is not asked again.
    next.allowedRules = old.row.allowedRules;
    if (!old.touched && old.row.verdict === next.verdict && old.row.rules.join() === next.rules.join() && !l.fixes.length) continue;
    await tx.update(leads).set({ ...next, data: actor.vault.sealJson(dataFor(l, old.data), leadPurpose(old.row.id)) }).where(eq(leads.id, old.row.id));
  }
  await refreshCounts(tx, batchId);
}

export async function refreshCounts(tx: Tx, batchId: string): Promise<void> {
  const rows = await tx.select({ verdict: leads.verdict, n: count() }).from(leads).where(eq(leads.batchId, batchId)).groupBy(leads.verdict);
  const n = (v: string) => rows.find((r) => r.verdict === v)?.n ?? 0;
  await tx.update(batches).set({ passed: n("pass"), toCheck: n("check"), failed: n("fail"), rowCount: rows.reduce((s, r) => s + r.n, 0) }).where(eq(batches.id, batchId));
}

export async function recheckBatch(actor: Actor, batchId: string): Promise<void> {
  await withWorkspace(actor.workspaceId, (tx) => recheck(tx, actor, batchId));
  await audit(actor, "Checked a file again");
}

/** Corrects one value and checks the file again, because one change can affect other rows. */
export async function editLead(actor: Actor, leadId: string, changes: Record<string, string>): Promise<void> {
  const clean = Object.entries(changes).map(([k, v]) => [k, tidy(v).slice(0, MAX_CELL)] as const);
  if (!clean.length || clean.length > 40) throw new Problem("Nothing to change.");
  await withWorkspace(actor.workspaceId, async (tx) => {
    const batchId = await heldBatch(tx, leadId);
    await recheck(tx, actor, batchId, (id, data, row) => {
      if (id !== leadId) return null;
      const lead: Lead = { ...data.lead, fields: { ...data.lead.fields }, answers: { ...data.lead.answers } };
      const fixes = [...data.fixes];
      for (const [key, value] of clean) {
        const isField = (FIELDS as readonly string[]).includes(key);
        const question = key.startsWith("question:") ? key.slice(9) : null;
        if (!isField && !question) throw new Problem("That column cannot be changed here.");
        const from = isField ? (lead.fields[key as FieldKey] ?? "") : (lead.answers[question!] ?? "");
        if (from === value) continue;
        if (isField) lead.fields[key as FieldKey] = value;
        else lead.answers[question!] = value;
        fixes.push({ field: key, from, to: value, why: `Changed by ${actor.name}` });
      }
      return { data: { ...data, lead, fixes }, allowedRules: row.allowedRules };
    });
  });
}

/** Lets leads through although a rule says otherwise. The note is kept with each lead. */
export async function allowLeads(actor: Actor, batchId: string, leadIds: string[], note: string): Promise<number> {
  const reason = z.string().trim().min(3, "Say why, so a colleague understands it later.").max(300).parse(note);
  const ids = new Set(z.array(z.uuid()).min(1, "Choose at least one lead.").max(5_000).parse(leadIds));
  let n = 0;
  await withWorkspace(actor.workspaceId, (tx) =>
    recheck(tx, actor, batchId, (id, data, row) => {
      if (!ids.has(id) || !row.rules.length) return null;
      n++;
      return { data: { ...data, allowNote: reason, allowedBy: actor.name }, allowedRules: [...new Set([...row.allowedRules, ...row.rules])] };
    }),
  );
  await audit(actor, "Allowed leads that break the spec", `${many(n, "lead")}. ${reason}`);
  return n;
}
export async function undoAllow(actor: Actor, leadId: string): Promise<void> {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const batchId = await heldBatch(tx, leadId);
    await recheck(tx, actor, batchId, (id, data) => (id === leadId ? { data: { ...data, allowNote: undefined, allowedBy: undefined }, allowedRules: [] } : null));
  });
}
async function heldBatch(tx: Tx, leadId: string): Promise<string> {
  const [row] = await tx.select({ batchId: leads.batchId, status: leads.status }).from(leads).where(eq(leads.id, z.uuid().parse(leadId)));
  if (!row) throw new Problem("Lead not found.", "not_found");
  if (row.status !== "held") throw new Problem("This lead was already delivered, so it cannot be changed.", "conflict");
  return row.batchId;
}

export async function deleteBatch(actor: Actor, batchId: string): Promise<void> {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [sent] = await tx.select({ n: count() }).from(leads).where(and(eq(leads.batchId, batchId), ne(leads.status, "held")));
    if (sent!.n) throw new Problem("Some leads in this file were delivered. The record of a delivery cannot be deleted.", "conflict");
    await tx.delete(batches).where(eq(batches.id, batchId));
  });
  await audit(actor, "Deleted a file");
}

// ---- Reading ----

export interface LeadView {
  id: string;
  rowNo: number;
  verdict: LeadRow["verdict"];
  status: LeadStatus;
  data: LeadData | null;
  refusalReason: string | null;
  standing: LeadRow["standing"];
  response: LeadRow["response"];
  refusedAt: Date | null;
  deliveryId: string | null;
}
export function viewLead(actor: Pick<Actor, "vault">, row: LeadRow): LeadView {
  return { id: row.id, rowNo: row.rowNo, verdict: row.verdict, status: row.status, data: row.data ? actor.vault.openJson<LeadData>(row.data, leadPurpose(row.id)) : null, refusalReason: row.refusalReason, standing: row.standing, response: row.response, refusedAt: row.refusedAt, deliveryId: row.deliveryId };
}

export const PAGE = 50;
export async function readBatch(actor: Actor, batchId: string, filter: { verdict?: string; rule?: string; page?: number } = {}) {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const [batch] = /^[0-9a-f-]{36}$/i.test(batchId) ? await tx.select().from(batches).where(eq(batches.id, batchId)) : [];
    if (!batch) throw new Problem("File not found.", "not_found");
    const { campaign, client } = (await findCampaign(tx, batch.campaignId))!;
    const where = and(
      eq(leads.batchId, batchId),
      ["pass", "check", "fail"].includes(filter.verdict ?? "") ? eq(leads.verdict, filter.verdict as "pass") : undefined,
      (RULES as readonly string[]).includes(filter.rule ?? "") ? sql`${filter.rule} = any(${leads.rules})` : undefined,
    );
    const [total] = await tx.select({ n: count() }).from(leads).where(where);
    const page = Math.min(Math.max(1, filter.page ?? 1), Math.max(1, Math.ceil(total!.n / PAGE)));
    const rows = await tx.select().from(leads).where(where).orderBy(asc(leads.rowNo)).limit(PAGE).offset((page - 1) * PAGE);
    const byRule = await tx.execute<{ rule: string; verdict: string; n: number }>(sql`select r as rule, count(*)::int as n, count(*) filter (where verdict = 'fail')::int as failed from leads, unnest(rules) r where batch_id = ${batchId} group by r order by n desc`);
    const list = (Array.isArray(byRule) ? byRule : (byRule as unknown as { rows: unknown[] }).rows) as { rule: RuleCode; n: number; failed: number }[];
    const [ready] = await tx.select({ n: count() }).from(leads).where(and(eq(leads.batchId, batchId), eq(leads.status, "held"), eq(leads.verdict, "pass"), isNotNull(leads.data)));
    const [held] = await tx.select({ n: count() }).from(leads).where(and(eq(leads.batchId, batchId), eq(leads.status, "held"), isNotNull(leads.data)));
    return { batch, campaign, client, leads: rows.map((r) => viewLead(actor, r)), total: total!.n, page, pages: Math.max(1, Math.ceil(total!.n / PAGE)), rules: list.map((r) => ({ rule: r.rule, n: Number(r.n), failed: Number(r.failed) })), ready: ready!.n, held: held!.n };
  });
}

export const listBatches = (workspaceId: string, campaignId: string) =>
  withWorkspace(workspaceId, (tx) => tx.select().from(batches).where(and(eq(batches.campaignId, campaignId), eq(batches.status, "checked"))).orderBy(desc(batches.createdAt)).limit(100));

/** The checked file with the result next to each row, for work outside Passmuster. */
export async function batchTable(actor: Actor, batchId: string, verdicts: ("pass" | "check" | "fail")[]) {
  const { rows, campaign, batch } = await withWorkspace(actor.workspaceId, async (tx) => {
    const [found] = await tx.select().from(batches).where(eq(batches.id, z.uuid().parse(batchId)));
    if (!found) throw new Problem("File not found.", "not_found");
    const c = (await findCampaign(tx, found.campaignId))!;
    return { batch: found, campaign: c.campaign, rows: await tx.select().from(leads).where(and(eq(leads.batchId, batchId), inArray(leads.verdict, verdicts), isNotNull(leads.data))).orderBy(asc(leads.rowNo)) };
  });
  const views = rows.map((r) => viewLead(actor, r));
  const extras = [...new Set(views.flatMap((v) => Object.keys(v.data!.lead.extra)))].slice(0, 100);
  const fields = FIELDS.filter((f) => views.some((v) => v.data!.lead.fields[f]));
  const headers = ["Row", "Result", "Problems", "What to look at", ...fields.map((f) => FIELD_LABELS[f]), ...campaign.spec.questions.map((q) => q.label), ...extras];
  const label = { pass: "Passes", check: "Needs a look", fail: "Fails" };
  const table = views.map((v) => {
    const d = v.data!;
    return [String(v.rowNo), label[v.verdict], d.findings.map((f) => RULE_LABELS[f.rule]).join("; "), d.findings.map((f) => f.message).join(" "), ...fields.map((f) => d.lead.fields[f] ?? ""), ...campaign.spec.questions.map((q) => d.lead.answers[q.id] ?? ""), ...extras.map((k) => d.lead.extra[k] ?? "")];
  });
  return { headers, rows: table, name: batch.fileName.replace(/\.[^.]+$/, "") };
}
