import "server-only";
import { and, asc, count, desc, eq, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { listSize, mergeLists, packList, unpackList, type StoredList } from "@/engine/lists";
import { specSchema, type MatchList, type Spec } from "@/engine/types";
import { layoutSchema } from "@/lib/layout";
import { computeLedger, type Ledger } from "@/lib/ledger";
import { entitlement } from "@/lib/plans";
import { type Tx, withWorkspace, database } from "../db/client";
import { campaigns, clients, deliveries, leads, lists, workspaces } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { emailField } from "./accounts";
import { audit, type Actor } from "./workspaces";

export type Campaign = typeof campaigns.$inferSelect;
export type Client = typeof clients.$inferSelect;

const cents = z.union([z.literal("").transform(() => null), z.null(), z.coerce.number().min(0, "Enter an amount of zero or more.").max(100_000).transform((v) => Math.round(v * 100))]);
const day = z.union([z.literal("").transform(() => null), z.null(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date.")]);

export const campaignSchema = z
  .object({
    name: z.string().trim().min(1, "Name the campaign.").max(120),
    booked: z.coerce.number({ message: "Enter how many leads the client ordered." }).int().min(0).max(1_000_000),
    price: cents,
    cost: cents,
    billingBasis: z.enum(["accepted", "delivered"]),
    startsOn: day,
    endsOn: day,
    reviewDays: z.coerce.number().int().min(1, "Give the client at least 1 day.").max(90, "Use at most 90 days."),
    reviewDayKind: z.enum(["business", "calendar"]),
    autoAccept: z.boolean(),
    spec: specSchema,
  })
  .refine((c) => !c.startsOn || !c.endsOn || c.endsOn >= c.startsOn, { message: "The end date is before the start date." })
  .refine((c) => c.spec.employeesMin === null || c.spec.employeesMax === null || c.spec.employeesMax >= c.spec.employeesMin, { message: "The largest company size is smaller than the smallest." });
export type CampaignInput = z.input<typeof campaignSchema>;

function columns(d: z.output<typeof campaignSchema>) {
  return { name: d.name, booked: d.booked, priceCents: d.price, costCents: d.cost, billingBasis: d.billingBasis, startsOn: d.startsOn, endsOn: d.endsOn, reviewDays: d.reviewDays, reviewDayKind: d.reviewDayKind, autoAccept: d.autoAccept, spec: d.spec };
}

export async function createCampaign(actor: Actor, client: { id: string } | { name: string }, input: CampaignInput): Promise<string> {
  const d = campaignSchema.parse(input);
  const [workspace] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  const id = await withWorkspace(actor.workspaceId, async (tx) => {
    await assertRoom(tx, workspace!);
    let clientId: string;
    if ("id" in client) {
      const [found] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, client.id));
      if (!found) throw new Problem("Choose a client.", "not_found");
      clientId = found.id;
    } else clientId = await insertClient(tx, actor.workspaceId, client.name);
    const [row] = await tx.insert(campaigns).values({ workspaceId: actor.workspaceId, clientId, currency: workspace!.currency, ...columns(d) }).returning({ id: campaigns.id });
    return row!.id;
  });
  await audit(actor, "Created a campaign", d.name);
  await track("campaign_created", actor);
  return id;
}

async function assertRoom(tx: Tx, workspace: typeof workspaces.$inferSelect) {
  const plan = entitlement(workspace).plan;
  if (plan.campaigns === null) return;
  const [open] = await tx.select({ n: count() }).from(campaigns).where(eq(campaigns.status, "active"));
  if (open!.n >= plan.campaigns) throw new Problem(`The ${plan.name} plan covers ${plan.campaigns} active campaigns. Finish one or choose a bigger plan.`, "limit");
}

export async function updateCampaign(actor: Actor, id: string, input: CampaignInput): Promise<void> {
  const d = campaignSchema.parse(input);
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.update(campaigns).set(columns(d)).where(eq(campaigns.id, id)).returning({ id: campaigns.id }));
  if (!rows.length) throw new Problem("Campaign not found.", "not_found");
  await audit(actor, "Changed a campaign", d.name);
}

export async function setCampaignStatus(actor: Actor, id: string, status: "active" | "finished"): Promise<void> {
  const [workspace] = await (await database()).select().from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  await withWorkspace(actor.workspaceId, async (tx) => {
    if (status === "active") await assertRoom(tx, workspace!);
    await tx.update(campaigns).set({ status }).where(eq(campaigns.id, id));
  });
  await audit(actor, status === "finished" ? "Finished a campaign" : "Reopened a campaign");
}

export async function deleteCampaign(actor: Actor, id: string): Promise<void> {
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.delete(campaigns).where(eq(campaigns.id, id)).returning({ name: campaigns.name }));
  if (rows[0]) await audit(actor, "Deleted a campaign", rows[0].name);
}

export async function getCampaign(workspaceId: string, id: string): Promise<{ campaign: Campaign; client: Client }> {
  const row = await withWorkspace(workspaceId, (tx) => findCampaign(tx, id));
  if (!row) throw new Problem("Campaign not found.", "not_found");
  return row;
}
export async function findCampaign(tx: Tx, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const [row] = await tx.select({ campaign: campaigns, client: clients }).from(campaigns).innerJoin(clients, eq(clients.id, campaigns.clientId)).where(eq(campaigns.id, id));
  return row;
}

// ---- Counts ----

const tally = {
  delivered: sql<number>`count(*) filter (where ${leads.status} <> 'held')::int`,
  accepted: sql<number>`count(*) filter (where ${leads.status} = 'accepted')::int`,
  waiting: sql<number>`count(*) filter (where ${leads.status} = 'delivered')::int`,
  refused: sql<number>`count(*) filter (where ${leads.status} = 'refused')::int`,
  open: sql<number>`count(*) filter (where ${leads.status} = 'refused' and ${leads.response} = 'open')::int`,
  agreed: sql<number>`count(*) filter (where ${leads.status} = 'refused' and ${leads.response} = 'agreed')::int`,
  disputed: sql<number>`count(*) filter (where ${leads.status} = 'refused' and ${leads.response} = 'disputed')::int`,
};

export async function campaignLedgers(tx: Tx, only?: string): Promise<{ campaign: Campaign; client: Pick<Client, "id" | "name">; ledger: Ledger; nextDue: Date | null }[]> {
  const rows = await tx.select({ campaign: campaigns, client: { id: clients.id, name: clients.name } }).from(campaigns).innerJoin(clients, eq(clients.id, campaigns.clientId)).where(only ? eq(campaigns.id, only) : undefined).orderBy(asc(campaigns.status), desc(campaigns.createdAt));
  const counts = new Map((await tx.select({ id: leads.campaignId, ...tally }).from(leads).where(only ? eq(leads.campaignId, only) : undefined).groupBy(leads.campaignId)).map((r) => [r.id, r]));
  const sent = new Map(
    (
      await tx
        .select({ id: deliveries.campaignId, replaced: sql<number>`coalesce(sum(${deliveries.replacementCount}), 0)::int`, nextDue: sql<string | null>`min(${deliveries.reviewDueAt}) filter (where ${deliveries.closedAt} is null and ${deliveries.reviewedAt} is null)` })
        .from(deliveries)
        .where(only ? eq(deliveries.campaignId, only) : undefined)
        .groupBy(deliveries.campaignId)
    ).map((r) => [r.id, r]),
  );
  return rows.map(({ campaign, client }) => {
    const c = counts.get(campaign.id);
    const s = sent.get(campaign.id);
    return {
      campaign,
      client,
      ledger: computeLedger({ booked: campaign.booked, delivered: c?.delivered ?? 0, accepted: c?.accepted ?? 0, waiting: c?.waiting ?? 0, open: c?.open ?? 0, agreed: c?.agreed ?? 0, disputed: c?.disputed ?? 0, replaced: s?.replaced ?? 0, priceCents: campaign.priceCents, costCents: campaign.costCents, basis: campaign.billingBasis }),
      nextDue: s?.nextDue ? new Date(s.nextDue) : null,
    };
  });
}

/** Why leads fail or are refused, for one campaign. */
export async function reasonCounts(tx: Tx, campaignId: string) {
  const failed = await tx.execute<{ rule: string; n: number }>(sql`select r as rule, count(*)::int as n from leads, unnest(rules) r where campaign_id = ${campaignId} and status = 'held' group by r order by n desc limit 12`);
  const refused = await tx.select({ reason: leads.refusalReason, n: sql<number>`count(*)::int`, supported: sql<number>`count(*) filter (where ${leads.standing} = 'supported')::int` }).from(leads).where(and(eq(leads.campaignId, campaignId), eq(leads.status, "refused"))).groupBy(leads.refusalReason).orderBy(desc(sql`count(*)`));
  const rows = Array.isArray(failed) ? failed : (failed as unknown as { rows: { rule: string; n: number }[] }).rows;
  return { failed: rows.map((r) => ({ rule: String(r.rule), n: Number(r.n) })), refused };
}

// ---- Clients ----

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Enter the client's name.").max(120),
  contactEmails: z.array(emailField).max(5, "Use at most 5 contacts."),
  layout: layoutSchema.optional(),
});

async function insertClient(tx: Tx, workspaceId: string, name: string): Promise<string> {
  const clean = clientSchema.shape.name.parse(name);
  const [same] = await tx.select({ id: clients.id }).from(clients).where(and(sql`lower(${clients.name}) = lower(${clean})`, isNull(clients.archivedAt)));
  if (same) return same.id;
  const [row] = await tx.insert(clients).values({ workspaceId, name: clean }).returning({ id: clients.id });
  return row!.id;
}
export async function createClient(actor: Actor, name: string): Promise<string> {
  const id = await withWorkspace(actor.workspaceId, (tx) => insertClient(tx, actor.workspaceId, name));
  await audit(actor, "Added a client", name);
  return id;
}
export async function updateClient(actor: Actor, id: string, input: z.input<typeof clientSchema>): Promise<void> {
  const d = clientSchema.parse(input);
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.update(clients).set({ name: d.name, contactEmails: [...new Set(d.contactEmails)], ...(d.layout ? { layout: d.layout } : {}) }).where(eq(clients.id, id)).returning({ id: clients.id }));
  if (!rows.length) throw new Problem("Client not found.", "not_found");
  await audit(actor, "Changed a client", d.name);
}
export async function deleteClient(actor: Actor, id: string): Promise<void> {
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.delete(clients).where(eq(clients.id, id)).returning({ name: clients.name }));
  if (rows[0]) await audit(actor, "Deleted a client", rows[0].name);
}
export const listClients = (workspaceId: string) => withWorkspace(workspaceId, (tx) => tx.select().from(clients).where(isNull(clients.archivedAt)).orderBy(asc(sql`lower(${clients.name})`)));

// ---- Lists ----

export type ListInfo = Pick<typeof lists.$inferSelect, "id" | "clientId" | "campaignId" | "kind" | "name" | "entries" | "updatedAt">;
const listInfo = { id: lists.id, clientId: lists.clientId, campaignId: lists.campaignId, kind: lists.kind, name: lists.name, entries: lists.entries, updatedAt: lists.updatedAt };

const storedSchema = z.object({
  emails: z.array(z.string().max(254)).max(100_000),
  domains: z.array(z.string().max(253)).max(100_000),
  companies: z.array(z.tuple([z.string().max(300), z.string().max(300)])).max(100_000),
});

export interface ListTarget {
  kind: "accounts" | "exclusion";
  clientId?: string | null;
  campaignId?: string | null;
}

/** Saves or replaces a list. Entries arrive already normalised by the same code that checks leads. */
export async function saveList(actor: Actor, target: ListTarget, name: string, entries: StoredList, replaceId?: string): Promise<string> {
  const d = unpackList(name, storedSchema.parse(entries));
  const size = listSize(d);
  if (!size) throw new Problem("The list has no emails, websites or company names in it.");
  if (size > 100_000) throw new Problem("A list can have up to 100,000 entries.");
  const clean = z.string().trim().min(1, "Name the list.").max(80).parse(name);
  const id = replaceId ?? crypto.randomUUID();
  const payload = actor.vault.sealJson(packList(d), `list:${id}`);
  await withWorkspace(actor.workspaceId, async (tx) => {
    if (replaceId) {
      const rows = await tx.update(lists).set({ name: clean, payload, entries: size, updatedAt: new Date() }).where(eq(lists.id, replaceId)).returning({ id: lists.id });
      if (!rows.length) throw new Problem("List not found.", "not_found");
      return;
    }
    if (target.kind === "accounts" && !target.campaignId) throw new Problem("A target account list belongs to one campaign.");
    // One target list per campaign, so it is always clear which one applies.
    if (target.kind === "accounts") await tx.delete(lists).where(and(eq(lists.campaignId, target.campaignId!), eq(lists.kind, "accounts")));
    await tx.insert(lists).values({ id, workspaceId: actor.workspaceId, kind: target.kind, clientId: target.clientId ?? null, campaignId: target.campaignId ?? null, name: clean, payload, entries: size });
  });
  await audit(actor, "Saved a list", `${clean}, ${size} entries`);
  await track("list_saved", actor, { kind: target.kind, entries: size });
  return id;
}
export async function deleteList(actor: Actor, id: string): Promise<void> {
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.delete(lists).where(eq(lists.id, id)).returning({ name: lists.name }));
  if (rows[0]) await audit(actor, "Removed a list", rows[0].name);
}
export async function listsFor(workspaceId: string, scope: { campaignId?: string; clientId?: string }): Promise<ListInfo[]> {
  return withWorkspace(workspaceId, (tx) => tx.select(listInfo).from(lists).where(scopeFilter(scope)).orderBy(asc(lists.name)));
}
function scopeFilter({ campaignId, clientId }: { campaignId?: string; clientId?: string }) {
  return or(and(isNull(lists.campaignId), isNull(lists.clientId)), campaignId ? eq(lists.campaignId, campaignId) : undefined, clientId ? eq(lists.clientId, clientId) : undefined);
}

export async function loadLists(tx: Tx, actor: Pick<Actor, "vault">, campaign: Campaign): Promise<{ targetAccounts: MatchList | null; exclusions: MatchList[] }> {
  const rows = await tx.select().from(lists).where(scopeFilter({ campaignId: campaign.id, clientId: campaign.clientId }));
  const open = (l: (typeof rows)[number]) => unpackList(l.name, actor.vault.openJson<StoredList>(l.payload, `list:${l.id}`));
  const accounts = rows.filter((l) => l.kind === "accounts").map(open);
  return { targetAccounts: accounts.length ? mergeLists(accounts[0]!.name, accounts) : null, exclusions: rows.filter((l) => l.kind === "exclusion").map(open) };
}

export const otherActiveCampaigns = (tx: Tx, id: string) => tx.select({ id: campaigns.id, name: campaigns.name, spec: campaigns.spec }).from(campaigns).where(ne(campaigns.id, id));
export type { Spec };
