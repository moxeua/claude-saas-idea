import "server-only";
import { createHash } from "node:crypto";
import { asc, desc, eq, sql } from "drizzle-orm";
import type { Tx } from "../db/client";
import { record, type RecordDetail } from "../db/schema";
import type { CountResult } from "./result";

/**
 * The public record of what staff changed on a ballot. Each line carries a mark made from its own text and the mark
 * before it, so a changed, added or missing line shows. Voters' receipts carry the mark of their moment, which keeps
 * copies of it outside our database.
 */
export type RecordLine = { line: number; at: Date; who: string; action: string; detail: RecordDetail; previous: string; mark: string };
export const FIRST = "0".repeat(64);

function markOf(ballotId: string, l: Omit<RecordLine, "mark">): string {
  // Postgres keeps no order of keys, so they are sorted before the mark is made.
  const detail = Object.keys(l.detail).sort().map((k) => [k, l.detail[k]]);
  return createHash("sha256").update(JSON.stringify([ballotId, l.line, l.at.toISOString(), l.who, l.action, detail, l.previous])).digest("hex");
}

/** `who` is a role, never a person. `detail` holds listed reasons, category names and numbers, never free text about someone. */
export async function addLine(tx: Tx, ballot: { id: string; workspaceId: string }, who: "The publisher" | "Fairest" | "The calendar", action: string, detail: RecordDetail = {}, at = new Date()): Promise<RecordLine> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ballot.id}, 7))`);
  const [last] = await tx.select({ line: record.line, mark: record.mark }).from(record).where(eq(record.ballotId, ballot.id)).orderBy(desc(record.line)).limit(1);
  const line = { line: (last?.line ?? 0) + 1, at, who, action, detail, previous: last?.mark ?? FIRST };
  const full = { ...line, mark: markOf(ballot.id, line) };
  await tx.insert(record).values({ ...full, ballotId: ballot.id, workspaceId: ballot.workspaceId });
  return full;
}

export const readRecord = (tx: Tx, ballotId: string): Promise<RecordLine[]> => tx.select({ line: record.line, at: record.at, who: record.who, action: record.action, detail: record.detail, previous: record.previous, mark: record.mark }).from(record).where(eq(record.ballotId, ballotId)).orderBy(asc(record.line));
export async function lastMark(tx: Tx, ballotId: string): Promise<{ line: number; mark: string } | null> {
  const [last] = await tx.select({ line: record.line, mark: record.mark }).from(record).where(eq(record.ballotId, ballotId)).orderBy(desc(record.line)).limit(1);
  return last ?? null;
}

/** One mark for the whole result, written into the line that finishes the count. A winner that was swapped later no longer fits it. */
export function resultMark(result: CountResult): string {
  const { seal: _, ...rest } = result;
  // Postgres keeps no order of keys, so they are sorted at every depth.
  const plain = (v: unknown): unknown => (Array.isArray(v) ? v.map(plain) : v && typeof v === "object" ? Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, plain(x)]) : v);
  return createHash("sha256").update(JSON.stringify(plain(rest))).digest("hex");
}

/** The first line where the record does not add up, or null when it is whole. With a result, also the line that fixed it. */
export function brokenAt(ballotId: string, lines: RecordLine[], result: CountResult | null = null): number | null {
  let previous = FIRST;
  for (const [i, l] of lines.entries()) {
    if (l.line !== i + 1 || l.previous !== previous || markOf(ballotId, l) !== l.mark) return i + 1;
    previous = l.mark;
  }
  if (!result) return null;
  const fixed = lines.findLast((l) => typeof l.detail.result === "string");
  return fixed?.detail.result === resultMark(result) ? null : (fixed?.line ?? lines.length);
}
export const shortMark = (mark: string) => mark.slice(0, 12);
/** Which line a mark from a receipt belongs to. */
export function findMark(lines: RecordLine[], typed: string): RecordLine | null {
  const wanted = typed.toLowerCase().replace(/[^0-9a-f]/g, "");
  return wanted.length < 12 ? null : (lines.find((l) => l.mark.startsWith(wanted.slice(0, 64))) ?? null);
}
