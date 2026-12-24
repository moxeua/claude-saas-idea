import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { nameKey, nearest } from "@/lib/names";
import type { Vault } from "../crypto";
import { withWorkspace, type Tx } from "../db/client";
import { advertisers, nominees } from "../db/schema";
import { Problem } from "../errors";
import { hold, onlyWhile, type Ballot } from "./public";
import { addLine } from "./record";
import type { Actor } from "./workspaces";

/** What the publisher typed, and what they said about names that look alike. Keys come from `nameKey`. */
interface Stored { names: string[]; /** Names on the ballot that are an advertiser, spelled differently. */ same: string[]; /** "name on the ballot|advertiser" pairs that are two businesses. */ other: string[] }

const BEFORE = ["draft", "soon", "nominate", "tidy"] as const;
const LOCKED = "The list is locked since voting opened.";
const seal = (vault: Vault, id: string, list: Stored) => vault.sealJson(list, `advertisers:${id}`);
async function open(tx: Tx, vault: Vault, id: string): Promise<{ entries: number; list: Stored | null } | null> {
  const [row] = await tx.select().from(advertisers).where(eq(advertisers.ballotId, id));
  return row ? { entries: row.entries, list: row.names ? vault.openJson<Stored>(row.names, `advertisers:${id}`) : null } : null;
}
const namesOn = async (tx: Tx, id: string) => (await tx.selectDistinct({ name: nominees.name }).from(nominees).where(and(eq(nominees.ballotId, id), inArray(nominees.status, ["approved", "proposed"])))).map((n) => n.name);

/** The businesses that advertised in the past year. Only numbers made from it are ever shown. Locks when voting opens. */
export async function saveAdvertisers(actor: Actor, ballot: Ballot, text: string): Promise<number> {
  const names = [...new Map(text.split(/[\n\r\t;]+/).map((x) => x.trim().slice(0, 120)).filter((x) => nameKey(x).length > 1).map((x) => [nameKey(x), x])).values()];
  if (names.length > 5_000) throw new Problem("Keep the list under 5,000 names.");
  await withWorkspace(actor.workspaceId, async (tx) => {
    onlyWhile(await hold(tx, ballot), [...BEFORE], LOCKED);
    // Answers about look-alikes hold for the names that are still on the list.
    const old = (await open(tx, actor.vault, ballot.id))?.list;
    const keys = new Set(names.map(nameKey));
    const list: Stored = { names, same: old?.same ?? [], other: (old?.other ?? []).filter((p) => keys.has(p.split("|")[1]!)) };
    if (!names.length) await tx.delete(advertisers).where(eq(advertisers.ballotId, ballot.id));
    else {
      const sealed = { names: seal(actor.vault, ballot.id, list), entries: names.length, updatedAt: new Date() };
      await tx.insert(advertisers).values({ ballotId: ballot.id, workspaceId: actor.workspaceId, ...sealed }).onConflictDoUpdate({ target: advertisers.ballotId, set: sealed });
    }
    if (ballot.publishedAt) await addLine(tx, ballot, "The publisher", "advertisers", { names: names.length });
  });
  return names.length;
}

export interface Doubt { /** As it stands on the ballot. */ name: string; /** As the publisher typed it. */ advertiser: string }
const doubtsIn = (list: Stored, onBallot: string[]): Doubt[] => {
  const listed = new Set([...list.names.map(nameKey), ...list.same]);
  const no = new Set(list.other);
  const open = [...new Map(onBallot.map((n) => [nameKey(n), n])).values()].filter((n) => !listed.has(nameKey(n)));
  return nearest(open, list.names, (name, advertiser) => no.has(`${nameKey(name)}|${nameKey(advertiser)}`)).map(([name, advertiser]) => ({ name, advertiser }));
};

/** The list for the rules page: how long it is, which names on the ballot are on it, and which look like one of them without being the same. */
export async function advertiserState(actor: Actor, ballotId: string): Promise<{ entries: number; matched: string[]; doubts: Doubt[] } | null> {
  return withWorkspace(actor.workspaceId, async (tx) => {
    const row = await open(tx, actor.vault, ballotId);
    if (!row?.list) return row && { entries: row.entries, matched: [], doubts: [] };
    const [names, listed] = [await namesOn(tx, ballotId), new Set([...row.list.names.map(nameKey), ...row.list.same])];
    const matched = [...new Map(names.filter((n) => listed.has(nameKey(n))).map((n) => [nameKey(n), n])).values()].sort((a, b) => a.localeCompare(b));
    return { entries: row.entries, matched, doubts: doubtsIn(row.list, names) };
  });
}

/** The publisher says whether two names that look alike are one business. */
export async function settleDoubt(actor: Actor, ballot: Ballot, input: { name: string; advertiser: string; same: boolean }): Promise<void> {
  const d = z.object({ name: z.string().max(200), advertiser: z.string().max(200), same: z.boolean() }).parse(input);
  await withWorkspace(actor.workspaceId, async (tx) => {
    onlyWhile(await hold(tx, ballot), [...BEFORE], LOCKED);
    const list = (await open(tx, actor.vault, ballot.id))?.list;
    const key = nameKey(d.name);
    if (!list?.names.some((n) => nameKey(n) === nameKey(d.advertiser)) || !(await namesOn(tx, ballot.id)).some((n) => nameKey(n) === key)) throw new Problem("One of the two names is gone. Reload the page.", "conflict");
    const next: Stored = d.same ? { ...list, same: [...new Set([...list.same, key])] } : { ...list, other: [...new Set([...list.other, `${key}|${nameKey(d.advertiser)}`])] };
    await tx.update(advertisers).set({ names: seal(actor.vault, ballot.id, next), updatedAt: new Date() }).where(eq(advertisers.ballotId, ballot.id));
  });
}

/** For the count: how many of these names advertise, and for how many the publisher left a look-alike open. */
export async function advertisersAmong(tx: Tx, vault: Vault, ballotId: string, names: string[]): Promise<{ advertisers: number | null; near: number; listed: number | null }> {
  const row = await open(tx, vault, ballotId);
  if (!row?.list) return { advertisers: null, near: 0, listed: row?.entries ?? null };
  const listed = new Set([...row.list.names.map(nameKey), ...row.list.same]);
  const unique = [...new Map(names.map((n) => [nameKey(n), n])).values()];
  return { advertisers: unique.filter((n) => listed.has(nameKey(n))).length, near: new Set(doubtsIn(row.list, unique).map((d) => d.name)).size, listed: row.entries };
}
