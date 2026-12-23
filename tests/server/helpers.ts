import { randomUUID } from "node:crypto";
import { vi } from "vitest";

// Next's request helpers do not exist outside a request.
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": "vitest" }), cookies: async () => ({ get: () => undefined, set: () => {} }) }));

import { emptySpec, type Lead, type Spec } from "@/engine/types";
import { Vault } from "@/server/crypto";
import { database } from "@/server/db/client";
import { emails, users, workspaces } from "@/server/db/schema";
import { signUp } from "@/server/services/accounts";
import { addChunk, runBatch, startBatch } from "@/server/services/batches";
import { createCampaign, type CampaignInput } from "@/server/services/campaigns";
import type { Actor } from "@/server/services/workspaces";
import { and, desc, eq } from "drizzle-orm";

export const PASSWORD = "correct horse battery";

export async function person(name = "Dana", overrides: { workspace?: string; referral?: string } = {}) {
  const email = `${name.toLowerCase()}-${randomUUID().slice(0, 8)}@seller.test`;
  const { userId, workspaceId } = await signUp({ name, email, password: PASSWORD, workspace: overrides.workspace ?? `${name} Leads`, referral: overrides.referral });
  await (await database()).update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return { email, userId, workspaceId, actor: await actorFor(workspaceId, userId, name) };
}
export async function actorFor(workspaceId: string, userId: string | null = null, name = "Dana"): Promise<Actor> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, workspaceId));
  return { workspaceId, userId, name, vault: new Vault(workspaceId, w!.dataKey) };
}
export const setWorkspace = async (id: string, values: Partial<typeof workspaces.$inferInsert>) => (await database()).update(workspaces).set(values).where(eq(workspaces.id, id));

export const spec = (values: Partial<Spec> = {}): Spec => ({ ...emptySpec(), ...values });
export const campaignInput = (values: Partial<CampaignInput> = {}): CampaignInput => ({ name: "Security report Q1", booked: 100, price: 45, cost: 20, billingBasis: "accepted", startsOn: null, endsOn: null, reviewDays: 5, reviewDayKind: "business", autoAccept: true, spec: spec({ countries: ["US"] }), ...values });
export const campaign = (actor: Actor, values: Partial<CampaignInput> = {}, client = "Northwind Security") => createCampaign(actor, { name: client }, campaignInput(values));

const FIRST = ["Maya", "Jon", "Aisha", "Tom", "Lena", "Carlos", "Priya", "Sam", "Nora", "Felix", "Ines", "Omar"];
const LAST = ["Keller", "Osei", "Marsh", "Ferrari", "Lindqvist", "Okafor", "Bennett", "Novak", "Ibarra", "Schmidt"];
/** Invented people on reserved domains, every one different. */
export function lead(i: number, fields: Lead["fields"] = {}, start = 2): Lead {
  const first = FIRST[i % FIRST.length]!;
  const last = `${LAST[i % LAST.length]!}${"abcdefghij"[Math.floor(i / 10) % 10]}${"abcdefghij"[Math.floor(i / 100) % 10]}`;
  return { row: start + i, fields: { first_name: first, last_name: last, email: `${first}.${last}@company${i}.example`.toLowerCase(), company: `Company ${i} Works`, job_title: "IT Director", country: "United States", ...fields }, answers: {}, extra: {} };
}
export const leadsFrom = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ ...lead(from + i), row: i + 2 }));

export async function check(actor: Actor, campaignId: string, rows: Lead[], now?: Date) {
  const id = await startBatch(actor, campaignId, "leads.csv");
  for (let i = 0; i * 1000 < rows.length; i++) await addChunk(actor, id, i, rows.slice(i * 1000, (i + 1) * 1000));
  return runBatch(actor, id, now);
}
export async function mailTo(recipient: string, template?: string) {
  return (await database()).select().from(emails).where(and(eq(emails.recipient, recipient), template ? eq(emails.template, template) : undefined)).orderBy(desc(emails.createdAt));
}
/** The built-in database answers raw SQL with { rows }, a server with a list. */
export const rowsOf = <T>(result: unknown): T[] => (Array.isArray(result) ? result : (result as { rows: T[] }).rows) as T[];
