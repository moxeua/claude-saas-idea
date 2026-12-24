import "server-only";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { newToken, sha256 } from "../crypto";
import { database } from "../db/client";
import { readyBallots } from "../db/schema";
import { Problem } from "../errors";
import { track } from "../events";
import { treeSchema, type TreeGroup } from "./ballots";

/** How long a prepared ballot waits for its paper. */
export const READY_DAYS = 60;
export type ReadyBallot = typeof readyBallots.$inferSelect;

const input = z.object({
  paper: z.string().trim().min(2, "Whose ballot is it?").max(80),
  place: z.string().trim().min(2, "Which town or area?").max(80),
  title: z.string().trim().min(3, "Give the ballot a name.").max(90),
  sourceUrl: z.url({ protocol: /^https?$/, error: "Paste the address of the page the winners stand on." }).max(500),
});

/** The owner prepares a ballot from a page the paper published itself. The link is shown once and only its hash is kept. */
export async function prepareReady(d: { paper: string; place: string; title: string; sourceUrl: string; tree: TreeGroup[] }): Promise<string> {
  const v = input.parse(d);
  const tree = treeSchema.parse(d.tree).map((g) => ({ name: g.name, categories: g.categories.map((c) => ({ name: c.name, nominees: c.nominees.map((n) => ({ name: n.name })) })) }));
  if (!tree.some((g) => g.categories.length)) throw new Problem("Paste a list with at least one category.");
  const token = newToken(24);
  await (await database()).insert(readyBallots).values({ ...v, tree, tokenHash: sha256(token), expiresAt: new Date(Date.now() + READY_DAYS * 86_400_000) });
  return token;
}
export const listReady = async () => (await database()).select().from(readyBallots).orderBy(desc(readyBallots.createdAt)).limit(300);
export async function dropReady(id: string): Promise<void> {
  await (await database()).delete(readyBallots).where(eq(readyBallots.id, z.uuid().parse(id)));
}

const byToken = (token: string) => and(eq(readyBallots.tokenHash, sha256(token)), gt(readyBallots.expiresAt, new Date()));
/** Whoever has the link can look at the list. It holds nothing but names the paper printed. */
export async function readReady(token: string): Promise<ReadyBallot | null> {
  if (token.length > 100) return null;
  const db = await database();
  const [row] = await db.select().from(readyBallots).where(byToken(token));
  if (row && !row.openedAt) {
    const first = await db.update(readyBallots).set({ openedAt: new Date() }).where(and(eq(readyBallots.id, row.id), isNull(readyBallots.openedAt))).returning({ id: readyBallots.id });
    if (first.length) await track("ready_opened");
  }
  return row ?? null;
}
/** The list goes into the reader's browser and from there into the account they open. The link stays good until its day comes. */
export async function takeReady(token: string): Promise<Pick<ReadyBallot, "tree" | "paper" | "place" | "title">> {
  const row = await readReady(String(token));
  if (!row) throw new Problem("This link is no longer good.", "not_found");
  if (!row.takenAt) {
    await (await database()).update(readyBallots).set({ takenAt: new Date() }).where(eq(readyBallots.id, row.id));
    await track("ready_taken");
  }
  return { tree: row.tree, paper: row.paper, place: row.place, title: row.title };
}
export async function deleteReady(token: string): Promise<void> {
  await (await database()).delete(readyBallots).where(byToken(String(token)));
}
