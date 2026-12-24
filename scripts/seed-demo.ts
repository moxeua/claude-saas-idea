// Fills a local database with an invented paper and ballots in every phase, to look around in the product.
// Run: npm run seed:demo, then npm run dev. Sign in as demo@fairest.test with the password below. Never for a real database.
import { existsSync } from "node:fs";

if (process.env.DATABASE_URL) throw new Error("This fills a database with invented people. It only runs on the built-in local one, so unset DATABASE_URL.");
process.env.LOCAL_DATABASE_DIR ??= ".data/pg";
process.env.LOCAL_MAIL_DIR ??= ".data/mail";
if (existsSync(`${process.env.LOCAL_DATABASE_DIR}/PG_VERSION`)) throw new Error(`${process.env.LOCAL_DATABASE_DIR} already holds a database. Move it away first, or set LOCAL_DATABASE_DIR to a new folder.`);

import { eq, sql } from "drizzle-orm";
import { Vault } from "../src/server/crypto";
import { closeDatabase, database } from "../src/server/db/client";
import { users, workspaces } from "../src/server/db/schema";
import { mailSettled } from "../src/server/email/send";
import { signUp } from "../src/server/services/accounts";
import { createBallot, treeFromSet } from "../src/server/services/ballots";
import { moveClock } from "./clock";
import { townBallot, townPaper } from "./invented-town";

const PASSWORD = "only-for-a-look-around";
const DAY = 86_400_000;
const now = Date.now();
const clock = (at: number) => moveClock(Math.min(at, now));

moveClock(now - 460 * DAY);
const { userId, workspaceId } = await signUp({ name: "Imogen Vance", email: "demo@fairest.test", password: PASSWORD });
const db = await database();
await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
await db.update(workspaces).set({ grantedPlan: "city" }).where(eq(workspaces.id, workspaceId));
const [w] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
const actor = { workspaceId, userId, name: "Imogen Vance", role: "owner" as const, vault: new Vault(workspaceId, w!.dataKey) };
const courier = await townPaper(actor);
const year = new Date(now).getUTCFullYear();

const ids = [await townBallot(actor, courier, { title: `Best of Quillhaven ${year - 1}`, year: year - 1, opens: now - 400 * DAY, days: 14, voters: 1_800, seed: 5, clock }),
  await townBallot(actor, courier, { title: "Best Holiday Shopping", year, opens: now - 15 * DAY, days: 14, voters: 1_500, seed: 21, clock, until: "settle", rules: { nominations: false, paper: "counted" } }),
  await townBallot(actor, courier, { title: `Best of Quillhaven ${year + 1}`, year: year + 1, opens: now - 9 * DAY, days: 21, voters: 2_600, seed: 8, clock, until: "vote", now })];
// Visits that fit the voters: of ten who open the page, four confirm a vote.
for (const id of ids) await db.execute(sql`
  insert into counts (workspace_id, ballot_id, day, kind, n)
  select v.workspace_id, v.ballot_id, v.created_at::date, k.kind, ceil(count(*) * k.rate)::int
  from voters v cross join (values ('ballot_viewed', 2.5), ('picks_started', 1.6), ('code_sent', 1.15), ('vote_confirmed', 1.0)) as k (kind, rate)
  where v.ballot_id = ${id} and v.phase = 'vote' group by 1, 2, 3, 4, k.rate on conflict do nothing`);
for (const id of ids) await db.execute(sql`
  insert into counts (workspace_id, ballot_id, nominee_id, day, kind, n)
  select n.workspace_id, n.ballot_id, n.id, current_date, k.kind, 1 + (12 + abs(hashtext(n.id::text)) % 90) / k.of
  from nominees n cross join (values ('nominee_viewed', 1), ('link_clicked', 9)) as k (kind, of) where n.ballot_id = ${id} and n.status = 'approved' on conflict do nothing`);
moveClock(null);
await createBallot(actor, { publicationId: courier.id, title: "Best of the County", year: year + 1, tree: treeFromSet("small"), way: "ready" });
await mailSettled();
await closeDatabase();
console.log(`Ready. Sign in as demo@fairest.test with the password in scripts/seed-demo.ts.`);
