import "server-only";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { CALL_STATES, type CallState } from "@/lib/calls";
import { nameKey } from "@/lib/names";
import { withWorkspace, type Tx } from "../db/client";
import { calls, nominees } from "../db/schema";
import { Problem } from "../errors";
import type { Ballot } from "./public";
import { listOf } from "./voting";
import type { Actor } from "./workspaces";

/**
 * Whom the sales people call: every business on the ballot once, however many categories it is in. It says what a business did
 * (asked for its page, bought something) and, once the winners are public, what it won. Never how it is doing while people vote.
 */
export interface CallRow {
  key: string;
  name: string;
  categories: string[];
  page: "none" | "asked" | "has";
  /** What it paid for on this ballot, in cents. */
  bought: number;
  currency: string | null;
  places: { category: string; place: number }[];
  state: CallState;
  phone: string;
  note: string;
}
export const CALLS_SHOWN = 50;
export interface CallFilter { q?: string; state?: CallState | "all"; page?: number; all?: boolean }

export async function listCalls(workspaceId: string, ballot: Ballot, filter: CallFilter = {}): Promise<{ rows: CallRow[]; total: number; everyone: number }> {
  const places = new Map<string, { category: string; place: number }[]>();
  return withWorkspace(workspaceId, async (tx) => {
    if (ballot.winnersAt && ballot.result) {
      const names = new Map(listOf<{ id: string; name: string }>(await tx.execute(sql`select id, name from categories where ballot_id = ${ballot.id}`)).map((c) => [c.id, c.name]));
      for (const c of ballot.result.categories) for (const w of c.winners) places.set(nameKey(w.name), [...(places.get(nameKey(w.name)) ?? []), { category: names.get(c.id) ?? "", place: w.place }]);
    }
    const q = filter.q?.trim().slice(0, 80) ?? "";
    const all = sql`
      select n.name_key as key, min(n.name) as name, json_agg(c.name order by c.position) as categories,
        bool_or(s.accepted_at is not null) as has, bool_or(a.id is not null) as asked,
        coalesce(k.state, 'open') as state, coalesce(k.phone, '') as phone, coalesce(k.note, '') as note,
        coalesce(max(o.cents), 0)::int as bought, max(o.currency) as currency
      from nominees n join categories c on c.id = n.category_id
        left join shops s on s.id = n.shop_id
        left join lateral (select id from shops x where x.ballot_id = n.ballot_id and x.name = n.name and x.confirmed_at is not null and x.refused_at is null limit 1) a on true
        left join lateral (select sum(price_cents) as cents, max(currency) as currency from orders where shop_id = s.id and status = 'paid') o on true
        left join calls k on k.ballot_id = n.ballot_id and k.name_key = n.name_key
      where n.ballot_id = ${ballot.id} and n.status = 'approved'
      group by n.name_key, k.state, k.phone, k.note`;
    const [everyone] = await tx.select({ n: sql<number>`count(distinct ${nominees.nameKey})::int` }).from(nominees).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "approved")));
    const state = filter.state && filter.state !== "all" ? sql`state = ${filter.state}` : sql`true`;
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const search = q ? sql`(name ilike ${like} or phone ilike ${like} or note ilike ${like} or categories::text ilike ${like})` : sql`true`;
    // Whoever has a page cares already, and whoever is in several categories hears about more than one thing.
    const found = listOf<Omit<CallRow, "page" | "places"> & { has: boolean; asked: boolean; total: number }>(await tx.execute(sql`
      select *, count(*) over ()::int as total from (${all}) x where ${state} and ${search}
      order by (state = 'no'), has desc, asked desc, json_array_length(categories) desc, name limit ${filter.all ? 100_000 : CALLS_SHOWN} offset ${filter.all ? 0 : (filter.page ?? 0) * CALLS_SHOWN}`));
    return { rows: found.map(({ has, asked, total: _, ...r }) => ({ ...r, page: has ? "has" : asked ? "asked" : "none", places: places.get(r.key) ?? [] })), total: found[0]?.total ?? 0, everyone: everyone!.n };
  });
}

const schema = z.object({
  state: z.enum(Object.keys(CALL_STATES) as [CallState, ...CallState[]]),
  phone: z.string().trim().max(40, "Keep the phone number under 40 characters."),
  note: z.string().trim().max(500, "Keep the note under 500 characters."),
});
export async function saveCall(actor: Actor, ballot: Ballot, key: string, input: z.input<typeof schema>): Promise<void> {
  const values = schema.parse(input);
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [known] = await tx.select({ n: count() }).from(nominees).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.nameKey, z.string().max(200).parse(key))));
    if (!known!.n) throw new Problem("This business is not on the ballot any more.", "not_found");
    await tx.insert(calls).values({ workspaceId: actor.workspaceId, ballotId: ballot.id, nameKey: key, ...values }).onConflictDoUpdate({ target: [calls.ballotId, calls.nameKey], set: { ...values, updatedAt: new Date() } });
  });
}

/** A new spelling keeps the phone number and the note, unless the new name has some of its own. */
export async function renameCall(tx: Tx, ballotId: string, from: string, to: string): Promise<void> {
  if (from === to) return;
  const [other] = await tx.select({ n: count() }).from(nominees).where(and(eq(nominees.ballotId, ballotId), eq(nominees.nameKey, from), inArray(nominees.status, ["approved", "proposed"])));
  await tx.execute(sql`insert into calls (ballot_id, workspace_id, name_key, state, phone, note) select ballot_id, workspace_id, ${to}, state, phone, note from calls where ballot_id = ${ballotId} and name_key = ${from} on conflict do nothing`);
  if (!other!.n) await tx.delete(calls).where(and(eq(calls.ballotId, ballotId), eq(calls.nameKey, from)));
}
/** Next year's list starts with the phone numbers and notes of this one. What was said is a year old, so everybody is open again. */
export const copyCalls = (tx: Tx, from: string, to: string) => tx.execute(sql`insert into calls (ballot_id, workspace_id, name_key, phone, note) select ${to}, workspace_id, name_key, phone, note from calls where ballot_id = ${from} and (phone <> '' or note <> '')`);
