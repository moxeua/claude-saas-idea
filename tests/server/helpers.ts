import { randomUUID } from "node:crypto";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { DEFAULT_RULES, type Rules } from "@/lib/ballot";
import { toLocal } from "@/lib/dates";
import { Vault } from "@/server/crypto";
import { database } from "@/server/db/client";
import { ballots, emails, nominees, picks, rises, users, voters, workspaces } from "@/server/db/schema";
import { mailSettled } from "@/server/email/send";
import { resetEnvForTests } from "@/server/env";
import { signUp } from "@/server/services/accounts";
import { advance, createBallot, createPublication, getBallot, publishBallot, readTree, saveSetup } from "@/server/services/ballots";
import { forget, loadPublic, vaultOf, type PublicBallot } from "@/server/services/public";
import { confirmCode, requestCode, type Visit } from "@/server/services/voting";
import type { Actor } from "@/server/services/workspaces";
import { jar } from "./request";

export { request } from "./request";

/** Settings with which plans are on sale. Gives back a function that takes them out again. */
export const PADDLE_SECRET = "pdl_ntfset_test";
export function connectBilling(): () => void {
  const all: Record<string, string> = { PADDLE_API_KEY: "test-key", PADDLE_CLIENT_TOKEN: "test_token", PADDLE_WEBHOOK_SECRET: PADDLE_SECRET };
  for (const p of ["TOWN", "CITY", "COUNTY"]) for (const i of ["MONTH", "YEAR"]) all[`PADDLE_PRICE_${p}_${i}`] = `pri_${p}_${i}`.toLowerCase();
  Object.assign(process.env, all);
  resetEnvForTests();
  return () => {
    for (const k of Object.keys(all)) delete process.env[k];
    resetEnvForTests();
  };
}
export const PASSWORD = "correct horse battery";
export const DAY = 86_400_000;
export const HOUR = 3_600_000;

export async function person(name = "Dana") {
  const email = `${name.toLowerCase()}-${randomUUID().slice(0, 8)}@paper.test`;
  const { userId, workspaceId } = await signUp({ name, email, password: PASSWORD });
  await (await database()).update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return { email, userId, workspaceId, actor: await actorFor(workspaceId, userId, name) };
}
export async function actorFor(workspaceId: string, userId: string | null = null, name = "Dana", role: Actor["role"] = "owner"): Promise<Actor> {
  const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, workspaceId));
  return { workspaceId, userId, name, role, vault: new Vault(workspaceId, w!.dataKey) };
}
export const setWorkspace = async (id: string, values: Partial<typeof workspaces.$inferInsert>) => void (await (await database()).update(workspaces).set(values).where(eq(workspaces.id, id)));
export const paidPlan = (id: string, plan: "town" | "city" | "county" = "town") => setWorkspace(id, { plan, billingStatus: "active", billingInterval: "year", periodEndsAt: new Date(Date.now() + 200 * DAY) });

export const paper = (actor: Actor, name = "Harborton Courier") => createPublication(actor, { name, place: "Harborton", country: "US", region: "TX", timezone: "America/Chicago" });
export const FOOD = [{ name: "Food", categories: ["Pizza", "Coffee", "Bakery"].map((c) => ({ name: c, nominees: ["Aldo's", "Blue Door", "Corner House"].map((n) => ({ name: `${n} ${c}` })) })) }];

/** A public ballot with voting open. Times can be moved with `setBallot`. */
export async function openBallot(actor: Actor, options: { rules?: Partial<Rules>; tree?: { name: string; categories: { name: string; nominees: { name: string }[] }[] }[]; title?: string } = {}) {
  const publication = await paper(actor, `Paper ${randomUUID().slice(0, 6)}`);
  const id = await createBallot(actor, { publicationId: publication.id, title: options.title ?? "Best of Harborton", year: 2027, tree: options.tree ?? FOOD, way: "ready" });
  const rules: Rules = { ...DEFAULT_RULES, nominations: false, minCategories: 1, ...options.rules };
  const local = (ms: number) => toLocal(new Date(Date.now() + ms), publication.timezone);
  const first = await getBallot(actor.workspaceId, id);
  await saveSetup(actor, first.ballot, publication, { title: first.ballot.title, intro: "", slug: "", rules, dates: { nominateFrom: rules.nominations ? local(-HOUR) : "", nominateUntil: rules.nominations ? local(5 * DAY) : "", voteFrom: local(rules.nominations ? 6 * DAY : -HOUR), voteUntil: local(20 * DAY) } });
  await publishBallot(actor, (await getBallot(actor.workspaceId, id)).ballot, publication);
  return { id, publication, ...(await seen(actor, id)) };
}
export async function seen(actor: Actor, id: string): Promise<{ page: PublicBallot; tree: Awaited<ReturnType<typeof readTree>> }> {
  const { ballot, publication } = await getBallot(actor.workspaceId, id);
  forget();
  return { page: (await loadPublic(publication.slug, ballot.slug))!, tree: await readTree(actor.workspaceId, id) };
}
export async function setBallot(id: string, values: Partial<typeof ballots.$inferInsert>) {
  await (await database()).update(ballots).set(values).where(eq(ballots.id, id));
  forget();
}
/** Closes voting now, as the calendar would. */
export async function close(actor: Actor, id: string) {
  await setBallot(id, { voteUntil: new Date(Date.now() - 1_000) });
  const { ballot, publication } = await getBallot(actor.workspaceId, id);
  await advance(ballot, publication);
  return (await getBallot(actor.workspaceId, id)).ballot;
}

/** Moves the question "Did you vote?" to three days ago, so that the time to answer is over. */
export async function waited(id: string) {
  const db = await database();
  const askedAt = new Date(Date.now() - 3 * DAY);
  await db.update(rises).set({ askedAt }).where(and(eq(rises.ballotId, id), isNotNull(rises.askedAt)));
  await db.update(voters).set({ lookAskedAt: askedAt }).where(and(eq(voters.ballotId, id), isNotNull(voters.lookAskedAt)));
}

/** Puts voters straight into the ballot, for counts that would take too long by mail. */
export async function crowd(id: string, nomineeId: string, n: number, status: "counted" | "check" | "aside" = "counted", /** With mail addresses, for tests that write to them. */ mails = false) {
  const db = await database();
  const [pick] = await db.select({ categoryId: nominees.categoryId, workspaceId: nominees.workspaceId }).from(nominees).where(eq(nominees.id, nomineeId));
  const { categoryId, workspaceId } = pick!;
  const vault = mails ? await vaultOf(workspaceId) : null;
  const rows = await db.insert(voters).values(Array.from({ length: n }, () => ({ workspaceId, ballotId: id, phase: "vote" as const, emailCode: randomUUID(), email: vault?.sealJson(`crowd-${randomUUID()}@example.com`, `voter:${id}`), receipt: randomUUID(), status, reasons: status === "counted" ? [] : [{ reason: "same_device" as const, points: 60 }] }))).returning({ id: voters.id });
  await db.insert(picks).values(rows.map((v) => ({ workspaceId, ballotId: id, voterId: v.id, categoryId, nomineeId, day: "2027-01-01" })));
  return rows.map((r) => r.id);
}

let device = 0;
export const visit = (over: Partial<Visit> = {}): Visit => ({ opened: Date.now() - 90_000, activeMs: 40_000, device: `device-${++device}-${"x".repeat(8)}`, look: `screen ${device % 40}`, zone: "America/Chicago", ...over });
export async function codeFor(address: string): Promise<string> {
  await mailSettled();
  const [m] = await mailTo(address, "code");
  return /^(\d{3}) (\d{3})/.exec(m!.subject)!.slice(1).join("");
}
export async function vote(page: PublicBallot, email: string, picks: Record<string, string>, over: { visit?: Partial<Visit>; optIn?: boolean; shared?: boolean; names?: Record<string, string> } = {}) {
  const sent = await requestCode(page, email, { picks, names: over.names ?? {}, visit: visit(over.visit) }, { optIn: over.optIn ?? false, shared: over.shared ?? false });
  return confirmCode(page, sent.ticket, await codeFor(email.trim().toLowerCase()));
}
export async function mailTo(recipient: string, template?: string) {
  return (await database()).select().from(emails).where(and(eq(emails.recipient, recipient), template ? eq(emails.template, template) : undefined)).orderBy(desc(emails.createdAt));
}
/** The built-in database answers raw SQL with { rows }, a server with a list. */
export const rowsOf = <T>(result: unknown): T[] => (Array.isArray(result) ? result : (result as { rows: T[] }).rows) as T[];
export const clearCookies = () => jar.clear();
