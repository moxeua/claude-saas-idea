import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Tx } from "../db/client";
import { categories, paperVotes } from "../db/schema";
import type { Ballot } from "./public";
import { tally, type Row, type Tally } from "./result";
import { listOf } from "./voting";

export interface Standing { rows: Row[]; paper: Map<string, number>; tally: Tally }

/** Adds the votes up as they stand now. Only to finish a count, or for a question whose answer never says who is ahead. */
export async function standing(tx: Tx, ballot: Pick<Ballot, "id" | "rules">): Promise<Standing> {
  const order = (await tx.select({ id: categories.id }).from(categories).where(eq(categories.ballotId, ballot.id)).orderBy(categories.position)).map((c) => c.id);
  const paper = new Map((await tx.select().from(paperVotes).where(eq(paperVotes.ballotId, ballot.id))).map((p) => [p.nomineeId, p.votes]));
  const rows = listOf<Row>(await tx.execute(sql`
    select n.category_id as category, n.id as nominee, n.name, n.status = 'removed' as removed, coalesce(v.status, 'counted') as status, v.decision, count(v.id)::int as votes
    from nominees n left join picks p on p.nominee_id = n.id left join voters v on v.id = p.voter_id and v.phase = 'vote'
    where n.ballot_id = ${ballot.id} and (n.status = 'approved' or (n.status = 'removed' and n.removed_after_opening))
    group by n.id, v.status, v.decision`));
  return { rows, paper, tally: tally(rows, paper, order, { places: ballot.rules.places, paperCounts: ballot.rules.paper === "counted" }) };
}
