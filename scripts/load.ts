// A town on its lunch break: readers open the ballot, ask for a code, type it, and look at their receipt.
// Everything goes over HTTP through the running production build, on a real Postgres.
// Run (see docs/testing.md): DATABASE_URL=postgres://…/fairest_load npm run load -- <readers per second> <seconds>
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { DEFAULT_RULES } from "../src/lib/ballot";
import { toLocal } from "../src/lib/dates";
import { Vault } from "../src/server/crypto";
import { closeDatabase, database, runMigrations } from "../src/server/db/client";
import { workspaces } from "../src/server/db/schema";
import { signUp } from "../src/server/services/accounts";
import { advance, createBallot, createPublication, getBallot, publishBallot, saveSetup } from "../src/server/services/ballots";
import { judgeBallot } from "../src/server/services/count";
import { TOWN } from "./invented-town";

const url = new URL(process.env.DATABASE_URL ?? "postgres://none");
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("This writes thousands of invented readers. It only runs on a database on this computer.");
const [perSecond, seconds] = [Number(process.argv[2] ?? 20), Number(process.argv[3] ?? 60)];
const app = process.env.APP_URL ?? "http://localhost:3000";

await runMigrations();
const db = await database();
const { userId, workspaceId } = await signUp({ name: "Load", email: `load-${Date.now()}@example.com`, password: "only-for-this-run" });
await db.update(workspaces).set({ grantedPlan: "county" }).where(eq(workspaces.id, workspaceId));
const [w] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
const actor = { workspaceId, userId, name: "Load", role: "owner" as const, vault: new Vault(workspaceId, w!.dataKey) };
const paper = await createPublication(actor, { name: `Load ${Date.now()}`, place: "Quillhaven", country: "US", region: "OH", timezone: "America/New_York" });
const id = await createBallot(actor, { publicationId: paper.id, title: "Best of Load", year: 2027, tree: TOWN, way: "ready" });
const get = async () => (await getBallot(workspaceId, id)).ballot;
const local = (ms: number) => toLocal(new Date(Date.now() + ms), paper.timezone);
await saveSetup(actor, await get(), paper, { title: "Best of Load", intro: "", slug: "", rules: { ...DEFAULT_RULES, nominations: false, minCategories: 3 }, dates: { nominateFrom: "", nominateUntil: "", voteFrom: local(-3_600_000), voteUntil: local(86_400_000 * 14) } });
await publishBallot(actor, await get(), paper);
await advance(await get(), paper);
const ballot = await get();
const where = [paper.slug, ballot.slug];
const page = `${app}/${where.join("/")}`;

const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node as Record<string, { exportedName?: string }>;
const action = (name: string) => { const found = Object.entries(manifest).find(([, a]) => a.exportedName === name); if (!found) throw new Error(`No action ${name} in the build`); return found[0]; };
const [send, confirm] = [action("sendCodeAction"), action("confirmCodeAction")];
const raw = postgres(url.toString(), { max: 4, onnotice: () => {} });
const { groups } = await (async () => { const rows = await raw`select c.id as category, n.id as nominee from categories c join nominees n on n.category_id = c.id where c.ballot_id = ${id}`; const m = new Map<string, string[]>(); for (const r of rows) m.set(r.category, [...(m.get(r.category) ?? []), r.nominee]); return { groups: [...m] }; })();

const times: Record<"open" | "code" | "confirm", number[]> = { open: [], code: [], confirm: [] };
const problems = new Map<string, number>();
let done = 0;
async function timed<T>(what: keyof typeof times, run: () => Promise<T>): Promise<T> { const t = performance.now(); const r = await run(); times[what].push(performance.now() - t); return r; }
async function call(id: string, args: unknown[], ip: string): Promise<string> {
  const r = await fetch(page, { method: "POST", headers: { "next-action": id, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", "x-forwarded-for": ip, "user-agent": "Mozilla/5.0 (load test)" }, body: JSON.stringify(args) });
  const text = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return text;
}
async function reader(n: number) {
  const email = `reader${n}@example.com`;
  const ip = `10.${(n >> 16) % 250}.${(n >> 8) % 250}.${n % 250}`;
  try {
    await timed("open", async () => { const r = await fetch(page, { headers: { "x-forwarded-for": ip } }); if (!r.ok) throw new Error(`open: HTTP ${r.status}`); await r.arrayBuffer(); });
    const picks = Object.fromEntries(groups.filter((_, i) => (i + n) % 3 === 0).map(([c, names]) => [c, names[(n * 7) % names.length]!]));
    const visit = { opened: Date.now() - 60_000, activeMs: 45_000, device: `device-${n}-xxxxxxxx`, look: `look ${n % 80}`, zone: "America/New_York" };
    const sent = await timed("code", () => call(send, [where, { picks, names: {}, visit, email, optIn: n % 3 === 0, shared: false }], ip));
    const ticket = /"ticket":"([0-9a-f-]{36})"/.exec(sent)?.[1];
    if (!ticket) throw new Error(`code: ${/"error":"([^"]+)"/.exec(sent)?.[1] ?? sent.slice(0, 120)}`);
    const [mail] = await raw`select subject from emails where recipient = ${email} and template = 'code' order by created_at desc limit 1`;
    const code = /^(\d{3}) (\d{3})/.exec(mail!.subject)!.slice(1).join("");
    const receipt = await timed("confirm", () => call(confirm, [where, ticket, code, false], ip));
    if (!/"receipt":"/.test(receipt)) throw new Error(`confirm: ${/"error":"([^"]+)"/.exec(receipt)?.[1] ?? receipt.slice(0, 120)}`);
    done++;
  } catch (e) { const m = e instanceof Error ? e.message : String(e); problems.set(m, (problems.get(m) ?? 0) + 1); }
}
const all: Promise<void>[] = [];
const start = performance.now();
const total = perSecond * seconds;
const offset = Date.now() % 1_000_000;
for (let n = 0; n < total; n++) {
  const wait = start + (n / perSecond) * 1000 - performance.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  all.push(reader(offset + n));
}
await Promise.all(all);
const took = (performance.now() - start) / 1000;
const q = (list: number[], p: number) => Math.round([...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))] ?? 0);
const [stored] = await raw`select count(*)::int as n from voters where ballot_id = ${id} and phase = 'vote'`;
console.log(`${total} readers in ${took.toFixed(0)} s: ${done} receipts, ${stored!.n} voters in the database, ${total - done} without a receipt`);
for (const [what, list] of Object.entries(times)) console.log(`${what.padEnd(8)} half under ${q(list, 0.5)} ms, 95% under ${q(list, 0.95)} ms, slowest ${q(list, 1)} ms`);
for (const [m, n] of problems) console.log(`${n} x ${m}`);
const t = performance.now();
const judged = await judgeBallot(await get());
console.log(`The checks looked at ${judged.voters} voters in ${Math.round(performance.now() - t)} ms`);
await raw.end();
await closeDatabase();
process.exitCode = done === total && stored!.n === total && q(times.confirm, 0.95) < 1_000 && q(times.code, 0.95) < 1_000 ? 0 : 1;
