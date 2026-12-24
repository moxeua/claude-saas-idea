import "server-only";
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import { phaseOf, type Phase } from "@/lib/ballot";
import { dayIn } from "@/lib/dates";
import { Vault } from "../crypto";
import { database, withWorkspace, type Tx } from "../db/client";
import { ballots, categories, counts, gone, groups, NOBODY, nominees, orders, publications, workspaces, type CountKind } from "../db/schema";
import { Problem } from "../errors";
import { entitlement } from "@/lib/plans";

export type Ballot = typeof ballots.$inferSelect;
export type Publication = typeof publications.$inferSelect;

export interface PublicNominee {
  id: string;
  name: string;
  key: string;
  about: string;
  link: string | null;
  imageId: string | null;
  /** The word "Paid" is shown next to it. */
  paid: boolean;
}
export interface Sponsor {
  name: string;
  link: string | null;
  imageId: string | null;
}
export interface PublicBallot {
  ballot: Ballot;
  publication: Publication;
  /** False on the free plan and up: shown larger there. */
  free: boolean;
  groups: { id: string; name: string; categories: { id: string; name: string; sponsor: Sponsor | null; nominees: PublicNominee[] }[] }[];
  sponsors: Sponsor[];
}

const KEEP = 8_000;
const kept = new Map<string, { until: number; value: Promise<PublicBallot | null> }>();
/** Staff changes show at once on this server and within seconds on the others. */
export function forget(ballotId?: string): void {
  void ballotId;
  kept.clear();
}

/** Everything a reader may see. Read from memory for a few seconds, so a rush does not reach the database. Drafts and practice runs do not exist here. */
export function loadPublic(publicationSlug: string, slug: string): Promise<PublicBallot | null> {
  const key = `${publicationSlug}/${slug}`;
  const hit = kept.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  if (kept.size > 500) kept.clear();
  const value = read(publicationSlug, slug).then((b) => (b && b.ballot.publishedAt && !b.ballot.practiceOf ? b : null));
  kept.set(key, { until: Date.now() + KEEP, value });
  value.catch(() => kept.delete(key));
  return value;
}

/** The same page for the people who work on it: also drafts and practice runs, never kept. */
export async function loadPreview(workspaceId: string, publicationSlug: string, slug: string): Promise<PublicBallot | null> {
  const b = await read(publicationSlug, slug);
  return b?.ballot.workspaceId === workspaceId ? b : null;
}

async function read(publicationSlug: string, slug: string): Promise<PublicBallot | null> {
  if (!/^[a-z0-9-]{3,60}$/.test(publicationSlug) || !/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const db = await database();
  const [found] = await db.select({ ballot: ballots, publication: publications, workspace: workspaces }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)).innerJoin(workspaces, eq(workspaces.id, ballots.workspaceId)).where(and(eq(publications.slug, publicationSlug), eq(ballots.slug, slug)));
  if (!found || found.workspace.suspendedAt) return null;
  return { ...(await shelf(found.ballot)), publication: found.publication, free: entitlement(found.workspace).plan.id === "free" };
}

/** The categories with the names a reader can choose. */
export async function shelf(ballot: Ballot): Promise<Omit<PublicBallot, "publication" | "free">> {
  return withWorkspace(ballot.workspaceId, async (tx) => {
    const [g, c, n, o] = [
      await tx.select().from(groups).where(eq(groups.ballotId, ballot.id)).orderBy(asc(groups.position)),
      await tx.select().from(categories).where(eq(categories.ballotId, ballot.id)).orderBy(asc(categories.position)),
      await tx.select().from(nominees).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "approved"))).orderBy(asc(nominees.name)),
      await tx.select().from(orders).where(and(eq(orders.ballotId, ballot.id), eq(orders.status, "paid"))).orderBy(asc(orders.paidAt)),
    ];
    const bigger = new Set(o.filter((x) => x.kind === "entry").map((x) => x.nomineeId));
    const sponsor = (x: (typeof o)[number]): Sponsor => ({ name: x.sponsorName, link: x.sponsorLink, imageId: x.imageId });
    const byCategory = new Map<string, PublicNominee[]>();
    for (const x of n) {
      const paid = bigger.has(x.id);
      const list = byCategory.get(x.categoryId) ?? [];
      // A picture and a description are what a bigger entry buys. The name is free.
      list.push({ id: x.id, name: x.name, key: x.nameKey, about: paid ? x.about : "", link: paid ? x.link : null, imageId: paid ? x.imageId : null, paid });
      byCategory.set(x.categoryId, list);
    }
    return {
      ballot,
      groups: g.map((x) => ({ id: x.id, name: x.name, categories: c.filter((y) => y.groupId === x.id).map((y) => { const s = o.find((z) => z.kind === "category" && z.categoryId === y.id); return { id: y.id, name: y.name, sponsor: s ? sponsor(s) : null, nominees: byCategory.get(y.id) ?? [] }; }) })).filter((x) => x.categories.length),
      sponsors: o.filter((x) => x.kind === "ballot").map(sponsor),
    };
  });
}

/**
 * The ballot as it is at this moment, held until the transaction ends. A page or a job read it earlier, and in between somebody can have
 * finished the count. Everything that changes a ballot asks this first and looks at the phase again. "share" lets readers vote side by side.
 */
export async function hold(tx: Tx, ballot: Pick<Ballot, "id">, how: "no key update" | "share" = "no key update"): Promise<Ballot> {
  const [now] = await tx.select().from(ballots).where(eq(ballots.id, ballot.id)).for(how);
  if (!now) throw new Problem("This ballot does not exist.", "not_found");
  return now;
}

/** A business that has its page, or asked for it. */
export const isClaimed = async (ballot: Pick<Ballot, "id" | "workspaceId">, nomineeId: string) => withWorkspace(ballot.workspaceId, async (tx) => (await tx.select({ id: nominees.id }).from(nominees).where(and(eq(nominees.id, nomineeId), eq(nominees.ballotId, ballot.id), isNotNull(nominees.shopId)))).length > 0);
export const isGone = async (path: string) => (await (await database()).select().from(gone).where(eq(gone.path, path)))[0] ?? null;
export const phaseNow = (b: Ballot, now = new Date()): Phase => phaseOf(b, now);
export function onlyWhile(ballot: Ballot, ok: Phase[], text: string): void {
  if (!ok.includes(phaseNow(ballot))) throw new Problem(text, "conflict");
}

/** The key of an account, for work that no signed-in person does. */
export const vaultOf = cache(async (workspaceId: string): Promise<Vault> => {
  const [w] = await (await database()).select({ key: workspaces.dataKey }).from(workspaces).where(eq(workspaces.id, workspaceId));
  return new Vault(workspaceId, w!.key);
});

/** Counts per day without persons. */
export async function countUp(ballot: Pick<Ballot, "id" | "workspaceId">, timezone: string, kind: CountKind, nomineeId: string = NOBODY): Promise<void> {
  await withWorkspace(ballot.workspaceId, (tx) => tx.insert(counts).values({ workspaceId: ballot.workspaceId, ballotId: ballot.id, nomineeId, day: dayIn(timezone), kind, n: 1 }).onConflictDoUpdate({ target: [counts.ballotId, counts.nomineeId, counts.day, counts.kind], set: { n: sql`${counts.n} + 1` } }));
}

/** Public ballots of one publication, newest first. */
export async function publicBallots(publicationSlug: string) {
  const db = await database();
  const [p] = await db.select({ publication: publications, suspendedAt: workspaces.suspendedAt }).from(publications).innerJoin(workspaces, eq(workspaces.id, publications.workspaceId)).where(eq(publications.slug, publicationSlug));
  if (!p || p.suspendedAt) return null;
  const list = await db.select().from(ballots).where(and(eq(ballots.publicationId, p.publication.id), isNull(ballots.practiceOf), isNull(ballots.removedAt), sql`${ballots.publishedAt} is not null`)).orderBy(sql`${ballots.publishedAt} desc`);
  return { publication: p.publication, ballots: list };
}
/** All names of one business on one ballot: a bakery can be nominated for bread and for coffee. */
export async function namesakes(ballot: Ballot, key: string) {
  return withWorkspace(ballot.workspaceId, (tx) => tx.select({ id: nominees.id, name: nominees.name, category: categories.name, categoryId: categories.id }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.nameKey, key), inArray(nominees.status, ["approved"]))).orderBy(asc(categories.position)));
}
