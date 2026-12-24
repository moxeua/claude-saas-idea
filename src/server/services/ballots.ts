import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { DEFAULT_RULES, phaseOf, reservedSlug, rulesLocked, slugFrom, type Phase, type Rules } from "@/lib/ballot";
import { dayIn, fromLocal, longDate, moment, validZone } from "@/lib/dates";
import { hasDomain, hasLink, leadsAway, nameKey, withoutLinks } from "@/lib/names";
import type { Plan } from "@/lib/plans";
import { SETS, type SetId } from "@/lib/ready";
import { database, withWorkspace, type Tx } from "../db/client";
import { ballots, categories, groups, nominees, orders, publications, shops, workspaces } from "../db/schema";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { Problem } from "../errors";
import { track } from "../events";
import { copyCalls } from "./calls";
import { closeVoting, finishCount } from "./count";
import { dropImage, saveImage } from "./images";
import { forget, hold, vaultOf, type Ballot, type Publication } from "./public";
import { addLine } from "./record";
import { mustUpgrade, ownerEmails, planOf, usedVoters } from "./usage";
import type { Actor } from "./workspaces";
import { mustNotBeBarred, mustNotReturn } from "./names";

// ---- Publications ----

const NO_ADDRESS = "Leave web addresses out here. Your website has a field of its own.";
/** Titles and questions stand in mails to readers, so no web address can be in them, also not the paper's own: anybody can claim any website. */
function mustNotLead(title: string): void {
  if (hasLink(title) || hasDomain(title)) throw new Problem(NO_ADDRESS);
}
const color = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Choose a colour.");
const webAddress = z.string().trim().max(300).transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v)).refine((v) => { if (!v) return true; try { return /^https?:$/.test(new URL(v).protocol) && new URL(v).hostname.includes("."); } catch { return false; } }, "Enter a full web address, like https://example.com.").transform((v) => v || null);
export const publicationSchema = z.object({
  name: z.string().trim().min(2, "Enter the name of the publication.").max(80).refine((v) => !leadsAway(v), `${NO_ADDRESS} Only a paper that is called like “Harborton.com”, and nothing more, can have one as its name.`),
  place: z.string().trim().min(2, "Enter the town or area.").max(80).refine((v) => !hasLink(v) && !hasDomain(v), NO_ADDRESS),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Choose a country."),
  region: z.string().trim().toUpperCase().max(3).transform((v) => v || null),
  timezone: z.string().refine(validZone, "Choose a time zone."),
  color: color.default("#1b3fc4"),
  website: webAddress.default(null as never),
  replyTo: z.string().trim().toLowerCase().max(254).refine((v) => !v || z.email().safeParse(v).success, "Enter a full email address.").transform((v) => v || null).default(null as never),
});

async function freeSlug(wanted: string): Promise<string> {
  const base = slugFrom(wanted).padEnd(3, "0");
  const db = await database();
  for (let i = 1; i < 200; i++) {
    const slug = i === 1 ? base : `${base.slice(0, 44)}-${i}`;
    if (reservedSlug(slug)) continue;
    // Addresses are unique across all publishers, so this looks past the wall between them.
    const [taken] = await db.select({ id: publications.id }).from(publications).where(eq(publications.slug, slug));
    if (!taken) return slug;
  }
  throw new Problem("Choose another name.");
}

export async function createPublication(actor: Actor, input: z.input<typeof publicationSchema>): Promise<Publication> {
  const d = publicationSchema.parse(input);
  const { plan } = await planOf(actor.workspaceId);
  const slug = await freeSlug(d.name);
  const made = await withWorkspace(actor.workspaceId, async (tx) => {
    const [n] = await tx.select({ n: count() }).from(publications);
    if (n!.n >= plan.publications) throw new Problem(`The ${plan.name} plan covers ${plan.publications} ${plan.publications === 1 ? "publication" : "publications"}. Choose a bigger plan to add one.`, "limit");
    const [row] = await tx.insert(publications).values({ ...d, workspaceId: actor.workspaceId, slug }).returning();
    return { row: row!, first: n!.n === 0 };
  });
  // An account starts with the name of the person who signed up. Colleagues know the paper, and invitations carry this name.
  if (made.first) await (await database()).update(workspaces).set({ name: d.name }).where(and(eq(workspaces.id, actor.workspaceId), sql`exists (select from memberships m join users u on u.id = m.user_id where m.workspace_id = ${workspaces.id} and m.role = 'owner' and u.name = ${workspaces.name})`));
  return made.row;
}
export async function updatePublication(actor: Actor, id: string, input: z.input<typeof publicationSchema>, logo?: unknown): Promise<void> {
  const d = publicationSchema.parse(input);
  const logoId = await saveImage(actor.workspaceId, logo);
  await withWorkspace(actor.workspaceId, async (tx) => {
    const running = await tx.select({ b: ballots }).from(ballots).where(and(eq(ballots.publicationId, id), isNotNull(ballots.publishedAt), isNull(ballots.finishedAt)));
    const [old] = await tx.select().from(publications).where(eq(publications.id, id));
    if (!old) throw new Problem("This publication does not exist.", "not_found");
    // The clock decides when a daily vote starts again and when a ballot closes.
    // The country and the state decide which votes look as if they came from far away.
    if ((old.timezone !== d.timezone || old.country !== d.country || old.region !== d.region) && running.some((r) => rulesLocked(phaseOf(r.b)))) throw new Problem("The country, the state and the time zone cannot change from the start of voting until the count is finished. The checks use them.", "conflict");
    await tx.update(publications).set({ ...d, ...(logoId ? { logoId } : {}) }).where(eq(publications.id, id));
    if (logoId) await dropImage(tx, old.logoId);
  });
  forget();
}
export const listPublications = (workspaceId: string) => withWorkspace(workspaceId, (tx) => tx.select().from(publications).orderBy(asc(publications.createdAt)));

// ---- Ballots ----

/** Names of categories stand in mails to winners. */
const harmlessName = (v: string) => !hasLink(v) && !hasDomain(v);
const NO_ADDRESS_IN = (what: string) => `The name of a ${what} cannot be a web address.`;
export interface TreeNominee { id?: string; name: string }
export interface TreeCategory { id?: string; name: string; nominees: TreeNominee[] }
export interface TreeGroup { id?: string; name: string; categories: TreeCategory[] }
export interface SavedGroup { id: string; name: string; categories: { id: string; name: string; nominees: { id: string; name: string }[] }[] }
export const treeSchema = z.array(z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Every group needs a name.").max(80).refine(harmlessName, NO_ADDRESS_IN("group")),
  categories: z.array(z.object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1, "Every category needs a name.").max(100).refine(harmlessName, NO_ADDRESS_IN("category")),
    nominees: z.array(z.object({ id: z.uuid().optional(), name: z.string().transform(withoutLinks).pipe(z.string().min(1, "A name cannot be only a web address.").max(100)) })).max(200, "Keep a category under 200 names."),
  })).max(400),
})).max(60, "Keep it under 60 groups.").refine((g) => g.reduce((n, x) => n + x.categories.length, 0) <= 500, "Keep the ballot under 500 categories.");

export const treeFromSet = (set: SetId): TreeGroup[] => SETS[set].groups.map((g) => ({ name: g.group, categories: g.categories.map((name) => ({ name, nominees: [] })) }));

const titleField = z.string().trim().min(3, "Give the ballot a name.").max(90);
async function ballotSlug(tx: Tx, publicationId: string, wanted: string): Promise<string> {
  const base = slugFrom(wanted, 54).padEnd(3, "0");
  const taken = new Set((await tx.select({ slug: ballots.slug }).from(ballots).where(eq(ballots.publicationId, publicationId))).map((b) => b.slug));
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!taken.has(slug)) return slug;
  }
}

export async function createBallot(actor: Actor, input: { publicationId: string; title: string; year: number; tree: TreeGroup[]; way: "ready" | "paste" | "type" | "copy" | "tool" }): Promise<string> {
  const title = titleField.parse(input.title);
  // A new ballot has only new rows. Ids that came along would reach into another ballot.
  const tree = treeSchema.parse(input.tree).map((g) => ({ name: g.name, categories: g.categories.map((c) => ({ name: c.name, nominees: c.nominees.map((n) => ({ name: n.name })) })) }));
  const id = await withWorkspace(actor.workspaceId, async (tx) => {
    const [p] = await tx.select().from(publications).where(eq(publications.id, z.uuid().parse(input.publicationId)));
    if (!p) throw new Problem("This publication does not exist.", "not_found");
    mustNotLead(title);
    const [row] = await tx.insert(ballots).values({ workspaceId: actor.workspaceId, publicationId: p.id, title, year: z.number().int().min(2020).max(2100).parse(input.year), slug: await ballotSlug(tx, p.id, title), rules: { ...DEFAULT_RULES, minCategories: Math.min(DEFAULT_RULES.minCategories, tree.reduce((n, g) => n + g.categories.length, 0) || DEFAULT_RULES.minCategories) } }).returning({ id: ballots.id });
    await writeTree(tx, actor.workspaceId, row!.id, tree, "last_year");
    return row!.id;
  });
  await track("ballot_created", actor, { way: input.way });
  return id;
}

export async function getBallot(workspaceId: string, id: string): Promise<{ ballot: Ballot; publication: Publication; phase: Phase }> {
  if (!z.uuid().safeParse(id).success) throw new Problem("This ballot does not exist.", "not_found");
  const [row] = await withWorkspace(workspaceId, (tx) => tx.select({ ballot: ballots, publication: publications }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(eq(ballots.id, id)));
  if (!row) throw new Problem("This ballot does not exist.", "not_found");
  if (await advance(row.ballot, row.publication)) return getBallot(workspaceId, id);
  return { ...row, phase: phaseOf(row.ballot) };
}
export async function listBallots(workspaceId: string) {
  return withWorkspace(workspaceId, async (tx) => {
    const rows = await tx.select({ ballot: ballots, publication: publications, categories: sql<number>`(select count(*)::int from categories c where c.ballot_id = ballots.id)`, voters: sql<number>`(select count(*)::int from voters v where v.ballot_id = ballots.id and v.phase = 'vote')` }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(isNull(ballots.practiceOf)).orderBy(desc(ballots.createdAt));
    return rows.map((r) => ({ ...r, phase: phaseOf(r.ballot) }));
  });
}

export async function readTree(workspaceId: string, ballotId: string): Promise<SavedGroup[]> {
  return withWorkspace(workspaceId, async (tx) => {
    const g = await tx.select().from(groups).where(eq(groups.ballotId, ballotId)).orderBy(asc(groups.position));
    const c = await tx.select().from(categories).where(eq(categories.ballotId, ballotId)).orderBy(asc(categories.position));
    const n = await tx.select({ id: nominees.id, name: nominees.name, categoryId: nominees.categoryId }).from(nominees).where(and(eq(nominees.ballotId, ballotId), eq(nominees.status, "approved"))).orderBy(asc(nominees.name));
    return g.map((x) => ({ id: x.id, name: x.name, categories: c.filter((y) => y.groupId === x.id).map((y) => ({ id: y.id, name: y.name, nominees: n.filter((z) => z.categoryId === y.id).map((z) => ({ id: z.id, name: z.name })) })) }));
  });
}

async function writeTree(tx: Tx, workspaceId: string, ballotId: string, tree: TreeGroup[], source: "staff" | "last_year"): Promise<void> {
  let place = 0;
  const base = { workspaceId, ballotId };
  await mustNotReturn(tx, ballotId, tree);
  for (const [i, g] of tree.entries()) {
    let groupId = g.id;
    if (groupId) await tx.update(groups).set({ name: g.name, position: i }).where(and(eq(groups.id, groupId), eq(groups.ballotId, ballotId)));
    else groupId = (await tx.insert(groups).values({ ...base, name: g.name, position: i }).returning({ id: groups.id }))[0]!.id;
    const fresh: { c: TreeCategory; position: number }[] = [];
    for (const c of g.categories) {
      const position = place++;
      if (c.id) {
        await tx.update(categories).set({ name: c.name, position, groupId }).where(and(eq(categories.id, c.id), eq(categories.ballotId, ballotId)));
        await writeNames(tx, workspaceId, ballotId, c.id, c.nominees, source);
      } else fresh.push({ c, position });
    }
    if (!fresh.length) continue;
    const rows = await tx.insert(categories).values(fresh.map((f) => ({ ...base, groupId: groupId!, name: f.c.name, position: f.position }))).returning({ id: categories.id, position: categories.position });
    const byPosition = new Map(rows.map((r) => [r.position, r.id]));
    const names = fresh.flatMap((f) => unique(f.c.nominees).map((n) => ({ ...base, categoryId: byPosition.get(f.position)!, name: n.name, nameKey: nameKey(n.name), status: "approved" as const, source })));
    for (let k = 0; k < names.length; k += 500) await tx.insert(nominees).values(names.slice(k, k + 500));
  }
}
/** Of two spellings of one business the first one stays. A row that is already on the ballot comes before a new one. */
const unique = (list: TreeNominee[]) => { const kept = new Map<string, TreeNominee>(); for (const n of [...list.filter((x) => x.id), ...list.filter((x) => !x.id)]) { const key = nameKey(n.name); if (key && !kept.has(key)) kept.set(key, n); } return list.filter((n) => kept.get(nameKey(n.name)) === n); };
async function writeNames(tx: Tx, workspaceId: string, ballotId: string, categoryId: string, list: TreeNominee[], source: "staff" | "last_year"): Promise<void> {
  const want = unique(list);
  const have = await tx.select({ id: nominees.id, name: nominees.name }).from(nominees).where(and(eq(nominees.categoryId, categoryId), eq(nominees.ballotId, ballotId), eq(nominees.status, "approved")));
  const kept = new Set(want.map((w) => w.id).filter(Boolean));
  await mustNotBeBarred(tx, categoryId, want.map((w) => w.name));
  const drop = have.filter((h) => !kept.has(h.id)).map((h) => h.id);
  if (drop.length) await tx.delete(nominees).where(inArray(nominees.id, drop));
  for (const w of want) {
    const old = have.find((h) => h.id === w.id);
    if (!old) await tx.insert(nominees).values({ workspaceId, ballotId, categoryId, name: w.name, nameKey: nameKey(w.name), status: "approved", source }).onConflictDoNothing();
    else if (old.name !== w.name) await tx.update(nominees).set({ name: w.name, nameKey: nameKey(w.name) }).where(eq(nominees.id, old.id));
  }
}

/** Groups, categories and names as the editor shows them. Only before readers have touched the ballot. */
export async function saveTree(actor: Actor, ballot: Ballot, input: TreeGroup[]): Promise<void> {
  const tree = treeSchema.parse(input);
  await withWorkspace(actor.workspaceId, async (tx) => {
    const phase = phaseOf(await hold(tx, ballot));
    if (phase !== "draft" && phase !== "soon") throw new Problem("Readers have started, so categories cannot change any more. Names can still be tidied up.", "conflict");
    const had = { groups: (await tx.select({ id: groups.id }).from(groups).where(eq(groups.ballotId, ballot.id))).map((x) => x.id), categories: (await tx.select({ id: categories.id }).from(categories).where(eq(categories.ballotId, ballot.id))).map((x) => x.id) };
    const kept = new Set([...tree.map((x) => x.id), ...tree.flatMap((x) => x.categories.map((y) => y.id))]);
    if ([...kept].some((id) => id && !had.groups.includes(id) && !had.categories.includes(id))) throw new Problem("This page is older than the ballot. Reload it and try again.", "conflict");
    // Writing first and deleting after keeps a category that moved to another group.
    await writeTree(tx, actor.workspaceId, ballot.id, tree, "staff");
    const goneCategories = had.categories.filter((id) => !kept.has(id));
    const goneGroups = had.groups.filter((id) => !kept.has(id));
    if (goneCategories.length) {
      // With the category the note would go that a name was taken off, and the name could come back.
      const [barred] = await tx.select({ category: categories.name }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(inArray(nominees.categoryId, goneCategories), eq(nominees.removedBy, "fairest"))).limit(1);
      if (barred) throw new Problem(`Fairest took a name off “${barred.category}”, so this category stays. Write to us if it has to go.`, "conflict");
    }
    if (goneCategories.length) await tx.delete(categories).where(inArray(categories.id, goneCategories));
    if (goneGroups.length) await tx.delete(groups).where(inArray(groups.id, goneGroups));
    if (ballot.publishedAt) await addLine(tx, ballot, "The publisher", "categories", { categories: tree.reduce((n, x) => n + x.categories.length, 0) });
  });
  forget(ballot.id);
}

// ---- Rules and dates ----

const rulesSchema = z.object({
  nominations: z.boolean(),
  frequency: z.enum(["once", "daily"]),
  minCategories: z.number().int().min(1, "Ask for at least one category.").max(50, "Ask for at most 50 categories."),
  places: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  showVotes: z.boolean(),
  finalists: z.number().int().min(2).max(50),
  paper: z.enum(["none", "shown", "counted"]),
  showBought: z.boolean(),
  showAdvertisers: z.boolean(),
}) satisfies z.ZodType<Rules>;
export interface SetupInput {
  title: string;
  intro: string;
  slug: string;
  rules: Rules;
  /** As typed, in the publication's own time. */
  dates: { nominateFrom: string; nominateUntil: string; voteFrom: string; voteUntil: string };
}
const DAY = 86_400_000;

function readDates(d: SetupInput["dates"], rules: Rules, zone: string) {
  const at = (text: string, name: string) => { const v = fromLocal(text, zone); if (!v) throw new Problem(`Choose a date and time for ${name}.`); return v; };
  const voteFrom = at(d.voteFrom, "the start of voting");
  const voteUntil = at(d.voteUntil, "the end of voting");
  if (voteUntil.getTime() - voteFrom.getTime() < 3_600_000) throw new Problem("Voting has to be open for at least an hour.");
  if (voteUntil.getTime() - voteFrom.getTime() > 90 * DAY) throw new Problem("Voting can be open for up to 90 days.");
  if (!rules.nominations) return { nominateFrom: null, nominateUntil: null, voteFrom, voteUntil };
  const nominateFrom = at(d.nominateFrom, "the start of nominations");
  const nominateUntil = at(d.nominateUntil, "the end of nominations");
  if (nominateUntil <= nominateFrom) throw new Problem("Nominations have to end after they start.");
  if (nominateUntil > voteFrom) throw new Problem("Voting has to start after nominations end.");
  return { nominateFrom, nominateUntil, voteFrom, voteUntil };
}

/** Name, rules and dates. From the first possible vote on, only the closing date can move, and only later. */
export async function saveSetup(actor: Actor, seen: Ballot, publication: Publication, input: SetupInput): Promise<void> {
  const rules = rulesSchema.parse(input.rules);
  const dates = readDates(input.dates, rules, publication.timezone);
  const now = new Date();
  if (dates.voteUntil <= now) throw new Problem("The end of voting is in the past.");
  const title = titleField.parse(input.title);
  mustNotLead(title);
  const slug = slugFrom(input.slug || title, 54);
  if (slug.length < 3) throw new Problem("Use at least three letters in the address.");
  const old = await withWorkspace(actor.workspaceId, async (tx) => {
    const ballot = await hold(tx, seen);
    const phase = phaseOf(ballot);
    if (rulesLocked(phase)) throw new Problem("The rules are locked since voting opened.", "conflict");
    if (phase !== "draft" && phase !== "soon" && rules.nominations !== ballot.rules.nominations) throw new Problem("Nominations have started, so they cannot be switched off any more.", "conflict");
    if (ballot.publishedAt && phase !== "soon" && dates.nominateFrom?.getTime() !== ballot.nominateFrom?.getTime()) throw new Problem("Nominations have already started.", "conflict");
    if (ballot.publishedAt && slug !== ballot.slug) throw new Problem("The address is public already, so it stays as it is.", "conflict");
    const [taken] = await tx.select({ id: ballots.id }).from(ballots).where(and(eq(ballots.publicationId, publication.id), eq(ballots.slug, slug), ne(ballots.id, ballot.id)));
    if (taken) throw new Problem("Another ballot of yours has this address.", "conflict");
    await tx.update(ballots).set({ title, intro: z.string().trim().max(600, "Keep the introduction under 600 characters.").parse(input.intro), slug, rules, ...dates }).where(eq(ballots.id, ballot.id));
    if (!ballot.publishedAt) return ballot;
    for (const [field, name] of [["nominateUntil", "nominations_end"], ["voteFrom", "voting_starts"], ["voteUntil", "voting_ends"]] as const) if (dates[field]?.getTime() !== ballot[field]?.getTime() && dates[field]) await addLine(tx, ballot, "The publisher", "date", { which: name, from: ballot[field] ? moment(ballot[field], publication.timezone) : null, to: moment(dates[field]!, publication.timezone) });
    if (JSON.stringify(sorted(rules)) !== JSON.stringify(sorted(ballot.rules))) await addLine(tx, ballot, "The publisher", "rules_changed");
    return ballot;
  });
  for (const line of ["showBought", "showAdvertisers"] as const) if (old.rules[line] && !rules[line]) await track("money_line_off", actor, { line });
  forget(seen.id);
}
const sorted = (r: Rules) => Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1));

export async function extendVoting(actor: Actor, seen: Ballot, publication: Publication, until: string): Promise<void> {
  const at = fromLocal(until, publication.timezone);
  if (!at) throw new Problem("Choose a date and time.");
  await withWorkspace(actor.workspaceId, async (tx) => {
    const ballot = await hold(tx, seen);
    if (phaseOf(ballot) !== "vote") throw new Problem("The closing date can only move while voting is open.", "conflict");
    if (at <= ballot.voteUntil!) throw new Problem("Once voting is open, the closing date can only move later. That protects everybody who is behind.", "conflict");
    if (at.getTime() - ballot.voteFrom!.getTime() > 90 * DAY) throw new Problem("Voting can be open for up to 90 days.");
    await tx.update(ballots).set({ voteUntil: at }).where(eq(ballots.id, ballot.id));
    await addLine(tx, ballot, "The publisher", "date", { which: "voting_ends", from: moment(ballot.voteUntil!, publication.timezone), to: moment(at, publication.timezone) });
  });
  forget(seen.id);
}

/** What still has to be done before a ballot can go public. */
export function missing(ballot: Ballot, tree: TreeGroup[]): string[] {
  const all = tree.flatMap((g) => g.categories);
  const out: string[] = [];
  if (!all.length) out.push("Add at least one category.");
  if (!ballot.voteFrom || !ballot.voteUntil) out.push("Set the dates.");
  else if (ballot.voteUntil <= new Date()) out.push("The end of voting is in the past.");
  else if (ballot.rules.nominations && (!ballot.nominateFrom || !ballot.nominateUntil)) out.push("Set the dates for nominations.");
  if (!ballot.rules.nominations) {
    const thin = all.filter((c) => c.nominees.length < 2);
    if (thin.length) out.push(`${thin.length === 1 ? `${thin[0]!.name} needs` : `${thin.length} categories need`} at least two names, because readers cannot nominate on this ballot.`);
  }
  if (all.length && ballot.rules.minCategories > all.length) out.push(`The rules ask for ${ballot.rules.minCategories} categories, but there are only ${all.length}.`);
  return out;
}

async function checkLive(tx: Tx, plan: Plan): Promise<void> {
  // Two people who publish in the same second take turns.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('live:' || current_setting('app.workspace_id')))`);
  const live = await tx.select({ b: ballots }).from(ballots).where(and(isNotNull(ballots.publishedAt), isNull(ballots.winnersAt), isNull(ballots.practiceOf), isNull(ballots.removedAt)));
  if (live.length >= plan.live) throw new Problem(`The ${plan.name} plan covers ${plan.live} open ${plan.live === 1 ? "ballot" : "ballots"} at the same time. Publish the winners of one, or choose a bigger plan.`, "limit");
}

export async function publishBallot(actor: Actor, ballot: Ballot, publication: Publication): Promise<string> {
  if (ballot.publishedAt) throw new Problem("This ballot is already public.", "conflict");
  if (ballot.practiceOf) throw new Problem("A practice run cannot go public.", "conflict");
  const [w] = await (await database()).select({ s: workspaces.suspendedAt }).from(workspaces).where(eq(workspaces.id, actor.workspaceId));
  if (w?.s) throw new Problem("This account is paused. Write to support.", "forbidden");
  const problems = missing(ballot, await readTree(actor.workspaceId, ballot.id));
  if (problems.length) throw new Problem(problems[0]!);
  const { plan } = await planOf(actor.workspaceId);
  await withWorkspace(actor.workspaceId, async (tx) => {
    await checkLive(tx, plan);
    if ((await hold(tx, ballot)).publishedAt) throw new Problem("This ballot is already public.", "conflict");
    const names = ballot.rules.nominations ? {} : { namesReadyAt: new Date() };
    await tx.update(ballots).set({ publishedAt: new Date(), ...names }).where(eq(ballots.id, ballot.id));
    await addLine(tx, ballot, "The publisher", "published", { closes: moment(ballot.voteUntil!, publication.timezone) });
  });
  forget(ballot.id);
  const url = `${env().APP_URL}/${publication.slug}/${ballot.slug}`;
  const first = ballot.rules.nominations ? `Nominations open on ${longDate(ballot.nominateFrom!, publication.timezone)}.` : `Voting opens on ${longDate(ballot.voteFrom!, publication.timezone)}.`;
  for (const o of await ownerEmails(actor.workspaceId)) await sendEmail(o.email, "published", { title: ballot.title, url, ballotId: ballot.id, opens: first }, { workspaceId: actor.workspaceId, dedupeKey: `published:${ballot.id}:${o.id}` });
  await track("ballot_published", actor, { nominations: ballot.rules.nominations });
  return url;
}

/** Things that happen by date. Safe to call as often as you like. True: something changed, so read the ballot again. */
export async function advance(ballot: Ballot, publication: Publication, now = new Date()): Promise<boolean> {
  const phase = phaseOf(ballot, now);
  let changed = false;
  if ((phase === "vote" || phase === "settle") && !ballot.openedAt) {
    changed = await withWorkspace(ballot.workspaceId, async (tx) => {
      const [first] = await tx.update(ballots).set({ openedAt: now }).where(and(eq(ballots.id, ballot.id), isNull(ballots.openedAt))).returning({ id: ballots.id });
      if (!first) return false;
      // From here on a new spelling is compared with the names as they stand now.
      await tx.update(nominees).set({ openingName: nominees.name }).where(and(eq(nominees.ballotId, ballot.id), isNull(nominees.openingName)));
      const [n] = await tx.select({ n: count() }).from(nominees).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "approved")));
      const r = ballot.rules;
      const at = new Date(Math.max(ballot.voteFrom!.getTime(), ballot.namesReadyAt?.getTime() ?? 0));
      await addLine(tx, ballot, "The calendar", "opened", { names: n!.n, frequency: r.frequency, at_least: r.minCategories, places: r.places, paper: r.paper, votes_shown: r.showVotes, bought_shown: r.showBought, advertisers_shown: r.showAdvertisers, closes: moment(ballot.voteUntil!, publication.timezone) }, at > now ? now : at);
      return true;
    });
    if (changed) forget(ballot.id);
  }
  if (phase === "settle" && !ballot.closedAt) {
    const closed = await closeVoting({ ...ballot, openedAt: ballot.openedAt ?? now }, now);
    forget(ballot.id);
    changed = closed || changed;
  }
  if ((phase === "settle" || phase === "counted") && ballot.kind === "poll" && !changed && ballot.closedAt) {
    // A poll has nothing to settle: held voters are not counted, and the result goes up at once. Two readers can come in the same second, so each
    // step is done by whoever is first, and the other one goes on.
    if (phase === "settle") await finishCount({ workspaceId: ballot.workspaceId, userId: null, name: "The calendar" }, ballot, "The calendar").catch((e) => { if (!(e instanceof Problem)) throw e; });
    await withWorkspace(ballot.workspaceId, async (tx) => {
      const [first] = await tx.update(ballots).set({ winnersAt: now }).where(and(eq(ballots.id, ballot.id), isNull(ballots.winnersAt), isNotNull(ballots.finishedAt))).returning({ id: ballots.id });
      if (first) await addLine(tx, ballot, "The calendar", "winners");
    });
    forget(ballot.id);
    changed = true;
  }
  return changed;
}

// ---- Winners ----

export async function publishWinners(actor: Actor, ballot: Ballot, publication: Publication): Promise<void> {
  const phase = phaseOf(ballot);
  if (phase !== "counted") throw new Problem(phase === "winners" ? "The winners are already public." : "Finish the count first.", "conflict");
  if (!ballot.practiceOf) {
    const [{ plan }, used] = await Promise.all([planOf(actor.workspaceId), usedVoters(actor.workspaceId)]);
    if (mustUpgrade(plan, used)) throw new Problem(`${used.toLocaleString("en-US")} readers voted this year, and the ${plan.name} plan covers ${plan.voters.toLocaleString("en-US")}. Move to the plan that fits, and the winners go up at once. Nothing is lost meanwhile.`, "limit");
  }
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [first] = await tx.update(ballots).set({ winnersAt: new Date() }).where(and(eq(ballots.id, ballot.id), isNull(ballots.winnersAt))).returning({ id: ballots.id });
    if (first) await addLine(tx, ballot, "The publisher", "winners");
  });
  forget(ballot.id);
  if (ballot.practiceOf) return;
  await track("winners_published", actor);
  await tellWinners(actor, ballot, publication);
}
async function tellWinners(actor: Actor, ballot: Ballot, publication: Publication): Promise<void> {
  const won = new Map<string, string[]>();
  const vault = await vaultOf(actor.workspaceId);
  const rows = await withWorkspace(actor.workspaceId, (tx) => tx.select({ id: nominees.id, shop: shops, category: categories.name }).from(nominees).innerJoin(shops, eq(shops.id, nominees.shopId)).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(eq(nominees.ballotId, ballot.id), isNotNull(shops.acceptedAt))));
  const ORDINAL = { 1: "First", 2: "Second", 3: "Third" } as const;
  for (const c of ballot.result?.categories ?? []) for (const w of c.winners) for (const r of rows) if (r.id === w.nomineeId) won.set(r.shop.id, [...(won.get(r.shop.id) ?? []), `${ORDINAL[w.place]} place: ${r.category}`]);
  for (const [shopId, places] of won) {
    const shop = rows.find((r) => r.shop.id === shopId)!.shop;
    await sendEmail(shop.email, "won", { shop: shop.name, title: ballot.title, paper: publication.name, places, link: `${env().APP_URL}/shop/${vault.openJson<string>(shop.tokenSealed, `shop:${ballot.id}`)}` }, { workspaceId: actor.workspaceId, sender: publication.name, replyTo: publication.replyTo ?? undefined, dedupeKey: `won:${shopId}` });
  }
}

/** Next year's draft: groups, categories, rules, and last year's first places as names. Never votes. */
export async function runAgain(actor: Actor, ballot: Ballot): Promise<string> {
  if (!ballot.winnersAt || ballot.kind !== "ballot") throw new Problem("Publish the winners first.", "conflict");
  const tree = await readTree(actor.workspaceId, ballot.id);
  const firsts = new Map((ballot.result?.categories ?? []).map((c) => [c.id, c.winners.filter((w) => w.place === 1).map((w) => ({ name: w.name }))]));
  const year = ballot.year + 1;
  const title = ballot.title.includes(String(ballot.year)) ? ballot.title.replace(String(ballot.year), String(year)) : `${ballot.title.slice(0, 85)} ${year}`;
  const id = await createBallot(actor, { publicationId: ballot.publicationId, title, year, way: "copy", tree: tree.map((g) => ({ name: g.name, categories: g.categories.map((c) => ({ name: c.name, nominees: firsts.get(c.id) ?? [] })) })) });
  await withWorkspace(actor.workspaceId, async (tx) => {
    await tx.update(ballots).set({ rules: ballot.rules, intro: ballot.intro, copiedFrom: ballot.id }).where(eq(ballots.id, id));
    await copyCalls(tx, ballot.id, id);
  });
  await track("ballot_repeated", actor);
  return id;
}
export async function deleteDraft(actor: Actor, ballot: Ballot): Promise<void> {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const now = await hold(tx, ballot);
    if (now.publishedAt && !now.practiceOf) throw new Problem("This ballot is public, so it cannot be deleted. Write to support if it has to go.", "conflict");
    await tx.delete(ballots).where(eq(ballots.id, ballot.id));
  });
  forget(ballot.id);
}

// ---- Short polls ----

export async function createPoll(actor: Actor, input: { publicationId: string; question: string; answers: string[]; until: string }): Promise<{ id: string; url: string }> {
  const question = z.string().trim().min(5, "Write the question.").max(90, "Keep the question under 90 characters.").parse(input.question);
  const typed = input.answers.map((name) => ({ name: name.trim().slice(0, 80) })).filter((a) => a.name);
  const answers = unique(typed);
  if (answers.length < typed.length) throw new Problem("Two of the answers are the same. Change one or leave it out.");
  if (answers.length < 2) throw new Problem("Give at least two answers.");
  if (answers.length > 12) throw new Problem("Give at most 12 answers.");
  const { plan } = await planOf(actor.workspaceId);
  const out = await withWorkspace(actor.workspaceId, async (tx) => {
    const [p] = await tx.select().from(publications).where(eq(publications.id, z.uuid().parse(input.publicationId)));
    if (!p) throw new Problem("This publication does not exist.", "not_found");
    mustNotLead(question);
    const until = fromLocal(input.until, p.timezone);
    const now = new Date();
    if (!until || until.getTime() < now.getTime() + 600_000) throw new Problem("Choose an end that is at least ten minutes away.");
    if (until.getTime() > now.getTime() + 60 * DAY) throw new Problem("A poll can run for up to 60 days.");
    await checkLive(tx, plan);
    const rules: Rules = { ...DEFAULT_RULES, nominations: false, minCategories: 1, places: 1, showVotes: true, showBought: false, showAdvertisers: false };
    const [row] = await tx.insert(ballots).values({ workspaceId: actor.workspaceId, publicationId: p.id, kind: "poll", title: question, year: Number(dayIn(p.timezone).slice(0, 4)), slug: await ballotSlug(tx, p.id, question), rules, voteFrom: now, voteUntil: until, publishedAt: now, namesReadyAt: now }).returning();
    await writeTree(tx, actor.workspaceId, row!.id, [{ name: "Poll", categories: [{ name: question, nominees: answers }] }], "staff");
    await addLine(tx, row!, "The publisher", "published", { closes: moment(until, p.timezone) }, now);
    return { ballot: row!, p };
  });
  await advance(out.ballot, out.p);
  await track("poll_created", actor);
  return { id: out.ballot.id, url: `${env().APP_URL}/${out.p.slug}/${out.ballot.slug}` };
}

/** Money already promised on a ballot, for the warning before a plan ends. */
export const paidOrders = (workspaceId: string, ballotId: string) => withWorkspace(workspaceId, async (tx) => (await tx.select({ n: count() }).from(orders).where(and(eq(orders.ballotId, ballotId), eq(orders.status, "paid"))))[0]!.n);
