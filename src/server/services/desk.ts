import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";
import { cache } from "react";
import { withWorkspace } from "../db/client";
import { ballots, counts, nominees, voters } from "../db/schema";
import { listOf } from "./voting";
import { sql } from "drizzle-orm";

/** What waits for a person on one ballot: new names and held voters. */
export const deskNumbers = cache((workspaceId: string, ballotId: string) =>
  withWorkspace(workspaceId, async (tx) => {
    const [n] = await tx.select({ n: count() }).from(nominees).where(and(eq(nominees.ballotId, ballotId), eq(nominees.status, "proposed")));
    const [v] = await tx.select({ n: count() }).from(voters).innerJoin(ballots, eq(ballots.id, voters.ballotId)).where(and(eq(voters.ballotId, ballotId), eq(voters.phase, "vote"), eq(voters.status, "check"), isNull(voters.decision), isNull(ballots.finishedAt)));
    return { names: n!.n, voters: v!.n };
  }),
);

export interface Day { day: string; voters: number }
/** Confirmed voters per day in the paper's own time, and how often the pages were opened. */
export function daily(workspaceId: string, ballotId: string, timezone: string): Promise<{ days: Day[]; views: Record<string, number> }> {
  return withWorkspace(workspaceId, async (tx) => {
    const days = listOf<Day>(await tx.execute(sql`select to_char(created_at at time zone ${timezone}, 'YYYY-MM-DD') as day, count(*)::int as voters from voters where ballot_id = ${ballotId} and phase = 'vote' group by 1 order by 1`));
    const seen = await tx.select({ kind: counts.kind, n: sql<number>`sum(${counts.n})::int` }).from(counts).where(eq(counts.ballotId, ballotId)).groupBy(counts.kind);
    return { days, views: Object.fromEntries(seen.map((s) => [s.kind, s.n])) };
  });
}
