// Writes the two invented ballots on the website, counted by the real code: an ordinary year, and one with every kind of cheat in it.
// Run: npm run sample
process.env.LOCAL_DATABASE_DIR = "memory";
import { writeFileSync } from "node:fs";
import { readCount } from "../src/server/services/countpage";
import { getBallot } from "../src/server/services/ballots";
import { practiceTruth } from "../src/server/services/practice";
import { listLooks } from "../src/server/services/looks";
import { loadPublic } from "../src/server/services/public";
import { eq } from "drizzle-orm";
import { toLocal } from "../src/lib/dates";
import { closeDatabase, database, withWorkspace } from "../src/server/db/client";
import { nominees, picks, voters, workspaces } from "../src/server/db/schema";
import { mailSettled } from "../src/server/email/send";
import { signUp } from "../src/server/services/accounts";
import { Vault } from "../src/server/crypto";
import { moveClock } from "./clock";
import { townBallot, townPaper } from "./invented-town";

const [trouble, calm] = [Date.UTC(2025, 9, 6, 13), Date.UTC(2026, 9, 5, 13)];
moveClock(trouble - 40 * 86_400_000);
const { userId, workspaceId } = await signUp({ name: "Sample", email: "sample@example.com", password: "only-for-this-run" });
await (await database()).update(workspaces).set({ grantedPlan: "town" });
const [w] = await (await database()).select().from(workspaces);
const actor = { workspaceId, userId, name: "Sample", role: "owner" as const, vault: new Vault(workspaceId, w!.dataKey) };
const paper = await townPaper(actor);
const seed = Number(process.argv[2] ?? 11);

async function write(id: string, file: string) {
  const { ballot } = await getBallot(workspaceId, id);
  const b = (await loadPublic(paper.slug, ballot.slug))!;
  const count = await readCount(ballot);
  const truth = await practiceTruth(workspaceId, id);
  const rises = (await listLooks(actor, id, "rise")).map(({ category, outcome, detail }) => ({ category, place: detail!.place, votes: detail!.votes, usual: detail!.usual, outcome, look: detail!.look }));
  const firsts = (await listLooks(actor, id, "first")).map(({ category, outcome, detail }) => ({ category, votes: detail!.votes, outcome, look: detail!.look }));
  const { result: _, ...plain } = b.ballot;
  writeFileSync(file, `${JSON.stringify({ b: { ...b, ballot: plain }, count, truth, rises, firsts }, null, 1)}\n`);
  const r = count.result!;
  console.log(file, { sums: count.sums, staff: r.staff, rises: r.rises, firsts: r.firsts, money: r.money, lines: count.lines.length });
  console.table(truth);
  console.log(rises.map((x) => `${x.category} ${x.place}: ${x.votes}/${x.usual} ${x.outcome} ${x.look?.yes}/${x.look?.asked} ${x.look?.othersYes}/${x.look?.othersAsked} ${x.look?.says}`).join("\n"));
  console.log(firsts.filter((x) => x.outcome || x.look?.says !== "same").map((x) => `first ${x.category}: ${x.votes} ${x.outcome} ${x.look?.yes}/${x.look?.asked} ${x.look?.othersYes}/${x.look?.othersAsked} ${x.look?.says}`).join("\n"));
  return b;
}
const id = await townBallot(actor, paper, { title: "Best of Quillhaven 2025", year: 2025, opens: trouble, days: 14, voters: 2_400, seed, clock: moveClock });
const b = await write(id, "src/site/bad-year.json");
await write(await townBallot(actor, paper, { title: "Best of Quillhaven 2026", year: 2026, opens: calm, days: 14, voters: 2_400, seed: seed + 1, clock: moveClock, kind: "calm" }), "src/site/sample.json");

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

await mailSettled();
await closeDatabase();
