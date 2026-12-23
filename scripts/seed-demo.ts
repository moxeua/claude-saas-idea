/**
 * Fills the development database with a workspace to look at: three clients, four campaigns,
 * and about 400 invented people on addresses that cannot exist. Run it while the app is stopped:
 *   npm run seed:demo
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Lead, Spec } from "../src/engine/types";
import { specSchema } from "../src/engine/types";
import { Vault } from "../src/server/crypto";
import { closeDatabase, database } from "../src/server/db/client";
import { users, workspaces } from "../src/server/db/schema";
import { signUp } from "../src/server/services/accounts";
import { addChunk, runBatch, startBatch } from "../src/server/services/batches";
import { createCampaign, type CampaignInput } from "../src/server/services/campaigns";
import { answerRefusals, clientLeads, createDelivery, listRefusals, openByToken, readDelivery, submitReview } from "../src/server/services/deliveries";
import type { Actor } from "../src/server/services/workspaces";

if (process.env.DATABASE_URL) throw new Error("This is for the built-in development database. Unset DATABASE_URL first.");

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
// The same numbers every time, so screenshots can be compared.
let state = 7;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const one = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

const FIRST = ["Maya", "Tom", "Lena", "Jon", "Priya", "Sam", "Aisha", "Felix", "Nora", "Ines", "Omar", "Grace", "Viktor", "Helen", "Ravi", "Paula", "Ben", "Dana", "Mika", "Yusuf"];
const LAST = ["Kellerton", "Osterly", "Marchetti", "Abernash", "Venkatar", "Okonjo", "Ibarrena", "Raymore", "Brandtner", "Lindgarde", "Carvalhosa", "Haddadin", "Whitlam", "Halloran", "Strandberg", "Deshmukhe", "Ashworthy", "Mirzoyan"];
const PLACE = ["Alder", "Bright", "Calder", "Dun", "East", "Fenni", "Glen", "Hollis", "Juniper", "Kestrel", "Lark", "Moss", "North", "Orchard", "Penn", "Quarry", "Red", "Stone", "Thorn", "Wex"];
const KIND = ["brook Foods", "water Clinics", "way Freight", "more Paper", "vale Insurance", "ford Steel", "rose Housing", "hill Energy", "gate Marine", "field Schools", "combe Retail", "ton Pharma"];
const GOOD = ["IT Director", "VP Information Technology", "Head of Infrastructure", "IT Manager", "Chief Information Officer", "Director of Security Operations", "Information Security Manager", "Cloud Operations Manager"];
const BAD = ["Marketing Coordinator", "Accountant", "Student", "Office Manager", "Network Lead", "Sales Representative"];

function invent(n: number, clean: number): Lead[] {
  return Array.from({ length: n }, (_, i) => {
    const [first, last, a, b] = [one(FIRST), one(LAST), one(PLACE), one(KIND)];
    const domain = `${a}${b.split(" ")[0]}-${Math.floor(random() * 90) + 10}.example`.toLowerCase();
    const wrong = random() > clean ? one(["title", "country", "size", "email", "phone"]) : "";
    return {
      row: i + 2,
      fields: {
        first_name: first,
        last_name: last,
        job_title: wrong === "title" ? one(BAD) : one(GOOD),
        company: `${a}${b}`,
        email: wrong === "email" ? `${first}.${last}${i}@gmail.com`.toLowerCase() : `${first}.${last}@${domain}`.toLowerCase(),
        country: wrong === "country" ? one(["Germany", "Brazil", "India"]) : one(["United States", "USA", "United Kingdom"]),
        employees: wrong === "size" ? "11-50" : one(["201-500", "501-1,000", "1,001-5,000", "5001+"]),
        phone: wrong === "phone" ? "555-01" : `+1 212 555 01${String(i % 100).padStart(2, "0")}`,
      },
      answers: {},
      extra: { "Asset downloaded": "Cloud security report" },
    };
  });
}
const spec = (more: Partial<Spec> = {}) => specSchema.parse({ countries: ["US", "GB"], seniorities: ["manager", "director", "head", "vp", "c_level"], functions: ["it", "security"], employeesMin: 200, perCompany: 4, ...more });
const order = (name: string, more: Partial<CampaignInput> = {}): CampaignInput => ({ name, booked: 200, price: 45, cost: 20, billingBasis: "accepted", startsOn: ago(30).toISOString().slice(0, 10), endsOn: ago(-20).toISOString().slice(0, 10), reviewDays: 5, reviewDayKind: "business", autoAccept: true, spec: spec(), ...more });

const email = "demo@passmuster.test";
const password = randomBytes(9).toString("base64url");
const db = await database();
if ((await db.select().from(users).where(eq(users.email, email))).length) throw new Error(`${email} exists already. Delete the folder .data/pg to start again.`);
const { userId, workspaceId } = await signUp({ name: "Robin Ashdown", email, password, workspace: "Fernhill Media (demo)" });
await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
const [w] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
const actor: Actor = { workspaceId, userId, name: "Robin Ashdown", vault: new Vault(workspaceId, w!.dataKey) };
const sender = { email, verified: true };

async function file(campaignId: string, name: string, leads: Lead[], when: Date) {
  const id = await startBatch(actor, campaignId, name);
  await addChunk(actor, id, 0, leads);
  await runBatch(actor, id, when);
  return id;
}
async function deliver(batchId: string, when: Date, replacements = 0) {
  return (await createDelivery(actor, { batchId, channel: "link", recipients: [], message: "", passcode: null, replacements, max: null }, sender, when)).id;
}
async function review(deliveryId: string, refuse: number, when: Date) {
  const view = (await openByToken((await readDelivery(actor, deliveryId)).link!.split("/d/")[1]!))!;
  const leads = await clientLeads(view);
  const reasons = ["wrong_title", "bad_email", "left_company", "duplicate", "wrong_size"] as const;
  await submitReview(view, { reviewer: "Casey Holt", acceptRest: true, refusals: leads.slice(3, 3 + refuse).map((l, i) => ({ leadId: l.id, reason: reasons[i % reasons.length]!, note: i % 3 ? "" : "Checked by our sales team" })) }, when);
}

const report = await createCampaign(actor, { name: "Larkspur Software" }, order("Cloud security report"));
const first = await deliver(await file(report, "webinar week 48.csv", invent(90, 0.75), ago(21)), ago(21));
await review(first, 9, ago(19));
const open = await listRefusals(actor, report);
await answerRefusals(actor, open.slice(0, 5).map((r) => r.id), "agreed", "", ago(18));
await answerRefusals(actor, open.slice(5, 7).map((r) => r.id), "disputed", "The title is in the spec we agreed on.", ago(18));
await deliver(await file(report, "webinar week 50.csv", invent(60, 0.8), ago(4)), ago(1), 3);
await file(report, "newsletter form.csv", invent(45, 0.7), ago(0));

const hiring = await createCampaign(actor, { name: "Tamarind HR" }, order("Hiring software guide", { booked: 80, price: 52, spec: spec({ countries: ["US"], functions: ["it"], perCompany: 2 }) }));
await review(await deliver(await file(hiring, "guide downloads.xlsx", invent(70, 0.85), ago(12)), ago(12)), 3, ago(9));
await createCampaign(actor, { name: "Oakhurst Data" }, order("Backup buyers, January", { booked: 300, price: 38 }));

await closeDatabase();
console.log(`Sign in at http://localhost:3000/login\n  ${email}\n  ${password}`);
