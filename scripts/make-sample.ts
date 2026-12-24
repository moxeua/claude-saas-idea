// Writes src/site/sample.json: the invented ballot on the website, counted by the real code.
// Run: npm run sample
process.env.LOCAL_DATABASE_DIR = "memory";
import { writeFileSync } from "node:fs";
import { readCount } from "../src/server/services/countpage";
import { getBallot } from "../src/server/services/ballots";
import { practiceTruth } from "../src/server/services/practice";
import { listRises } from "../src/server/services/count";
import { loadPublic } from "../src/server/services/public";
import { eq } from "drizzle-orm";
import { toLocal } from "../src/lib/dates";
import { closeDatabase, database, withWorkspace } from "../src/server/db/client";
import { nominees, picks, voters, workspaces } from "../src/server/db/schema";
import { signUp } from "../src/server/services/accounts";
import { Vault } from "../src/server/crypto";
import { moveClock } from "./clock";
import { townBallot, townPaper } from "./invented-town";

const opens = Date.UTC(2026, 9, 5, 13);
moveClock(opens - 40 * 86_400_000);
const { userId, workspaceId } = await signUp({ name: "Sample", email: "sample@example.com", password: "only-for-this-run" });
await (await database()).update(workspaces).set({ grantedPlan: "town" });
const [w] = await (await database()).select().from(workspaces);
const actor = { workspaceId, userId, name: "Sample", role: "owner" as const, vault: new Vault(workspaceId, w!.dataKey) };
const paper = await townPaper(actor);
const id = await townBallot(actor, paper, { title: "Best of Quillhaven 2026", year: 2026, opens, days: 14, voters: 2_400, seed: Number(process.argv[2] ?? 11), clock: moveClock });
const { ballot } = await getBallot(workspaceId, id);
const b = (await loadPublic(paper.slug, ballot.slug))!;
const count = await readCount(ballot);
const truth = await practiceTruth(workspaceId, id);
const rises = (await listRises(actor, id)).map(({ category, place, votes, usual, outcome, look }) => ({ category, place, votes, usual, outcome, look }));
// The same votes as the table another tool would export, for the free check of an old ballot.
const people = await withWorkspace(workspaceId, (tx) => tx.select().from(voters).where(eq(voters.ballotId, id)).orderBy(voters.createdAt));
const chosen = await withWorkspace(workspaceId, (tx) => tx.select({ voterId: picks.voterId, categoryId: picks.categoryId, name: nominees.name }).from(picks).innerJoin(nominees, eq(nominees.id, picks.nomineeId)).where(eq(picks.ballotId, id)));
const byVoter = new Map<string, Record<string, string>>();
for (const c of chosen) byVoter.set(c.voterId, { ...byVoter.get(c.voterId), [c.categoryId]: c.name });
const all = b.groups.flatMap((g) => g.categories);
const networks = [...new Set(people.map((p) => p.trace!.net.address))];
const cell = (x: string) => (/[",]/.test(x) ? `"${x.replaceAll('"', '""')}"` : x);
const letters = (x: number): string => (x < 26 ? "" : letters(Math.floor(x / 26) - 1)) + String.fromCharCode(97 + (x % 26));
const table = people.map((p) => {
  const n = networks.indexOf(p.trace!.net.address);
  // 198.18.0.0/15 is set apart for tests, so these addresses belong to nobody.
  const box = actor.vault.openJson<string>(p.email!, `voter:${id}`);
  // The invented click farm makes its mailboxes to one pattern: letters and four digits.
  const mail = p.trace!.mail.shape === "aaaaaaaaaaa9999" ? `${box.replace(/[^a-z]/g, "").slice(0, 11)}${1000 + n}@mail.example` : box.replace(/\d+@/, `${letters(n)}@`);
  return [toLocal(p.createdAt, paper.timezone).replace("T", " "), mail, `198.18.${n >> 8}.${n & 255}`, ...all.map((c) => byVoter.get(p.id)?.[c.id] ?? "")];
});
writeFileSync("public/data/old-ballot-sample.csv", [["Timestamp", "Email Address", "IP Address", ...all.map((c) => c.name)], ...table].map((r) => r.map(cell).join(",")).join("\n"));

const { result: _, ...plain } = b.ballot;
writeFileSync("src/site/sample.json", `${JSON.stringify({ b: { ...b, ballot: plain }, count, truth, rises }, null, 1)}\n`);
console.log({ sums: count.sums, staff: count.staff, rises: count.result?.rises, money: count.result?.money, lines: count.lines.length });
console.table(truth);
console.log(JSON.stringify(rises, null, 1));
await closeDatabase();
