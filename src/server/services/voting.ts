import "server-only";
import { createHmac, randomInt } from "node:crypto";
import { and, count, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { nameKey, nameProblem, similar } from "@/lib/names";
import { dayIn } from "@/lib/dates";
import type { Plan } from "@/lib/plans";
import { newToken, sameText, sha256, type Vault } from "../crypto";
import { database, withWorkspace, type Tx } from "../db/client";
import { nominees, picks, tickets, voterKeys, voters, type StoredTrace, type TicketPayload } from "../db/schema";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { Problem } from "../errors";
import { track } from "../events";
import { limit, neighbourhood, TooMany } from "../limits";
import { readMailbox, veiled } from "@/lib/mailbox";
import { isThrowaway, origin } from "../network";
import { spendMail } from "../email/caps";
import { countUp, hold, phaseNow, vaultOf, type Ballot, type Publication, type PublicBallot } from "./public";
import { lastMark, shortMark } from "./record";
import { planOf, usedVoters, votersThisYear } from "./usage";

export const CODE_MINUTES = 30;
const PER_DAY = 5;
/** The same mailbox on all ballots together, so that nobody can fill a stranger’s inbox through many polls. */
const PER_BOX = 12;
/** So many codes can leave from one connection in a day before anybody looks how many came back. */
const UNUSED = 50;
/** On a daily ballot somebody whose browser forgets them needs a new code each day, so only the daily limit holds there. */
const perBallot = (b: Ballot) => (b.rules.frequency === "daily" ? 500 : 10);
/** With "once", every pick is stored under one day, so the database itself allows only one per category. */
const ONCE = "2000-01-01";

/** What the page tells us about the visit. All of it can be made up, so none of it can do more than raise a question. */
export const visitSchema = z.object({
  opened: z.number().int().min(0),
  activeMs: z.number().int().min(0).max(86_400_000),
  device: z.string().regex(/^[\w-]{10,40}$/).nullable(),
  look: z.string().max(200),
  zone: z.string().max(60).nullable(),
});
export type Visit = z.infer<typeof visitSchema>;
const id = z.uuid();
export const voteSchema = z.object({
  picks: z.record(id, id).refine((p) => Object.keys(p).length <= 600, "Too many categories."),
  names: z.record(id, z.string().trim().max(80)).refine((p) => Object.keys(p).length <= 600, "Too many categories."),
  visit: visitSchema,
});
export type VoteInput = z.infer<typeof voteSchema>;

type Open = { ballot: Ballot; publication: Publication; phase: "nominate" | "vote" };
function openPhase(ballot: Ballot): "nominate" | "vote" {
  const phase = phaseNow(ballot);
  if (ballot.removedAt) throw new Problem("This ballot was taken down.", "not_found");
  if (phase !== "nominate" && phase !== "vote") throw new Problem(phase === "settle" || phase === "counted" || phase === "winners" ? "Voting has closed. Your picks were not sent." : "Voting is not open yet.", "conflict");
  return phase;
}

/** Checks picks against the ballot as it is now. Returns only what the ballot knows. */
function checkPicks(b: PublicBallot, phase: "nominate" | "vote", input: VoteInput): { picks: Record<string, string>; names: Record<string, string> } {
  const all = new Map(b.groups.flatMap((g) => g.categories).map((c) => [c.id, c]));
  const names: Record<string, string> = {};
  const chosen: Record<string, string> = {};
  if (phase === "nominate") {
    for (const [category, typed] of Object.entries(input.names)) {
      if (!typed || !all.has(category)) continue;
      const problem = nameProblem(typed);
      if (problem) throw new Problem(`${all.get(category)!.name}: ${problem}`);
      names[category] = typed.replace(/\s+/g, " ");
    }
    if (!Object.keys(names).length) throw new Problem("Write at least one name first.");
    return { picks: {}, names };
  }
  for (const [category, nominee] of Object.entries(input.picks)) if (all.get(category)?.nominees.some((n) => n.id === nominee)) chosen[category] = nominee;
  const total = Object.keys(chosen).length;
  const need = Math.min(b.ballot.rules.minCategories, all.size);
  if (!total) throw new Problem("Choose somebody first.");
  if (total < need) throw new Problem(`Vote in at least ${need} categories. ${need - total} more to go.`);
  return { picks: chosen, names };
}

/** One-way codes for the address and the device that mean nothing outside this ballot. */
function traceOf(vault: Vault, ballotId: string, visit: Visit, from: Awaited<ReturnType<typeof origin>>, agent: string, mail: { domain: string; shape: string }): StoredTrace {
  const now = Date.now();
  return {
    opened: Math.min(Math.max(visit.opened, now - 86_400_000), now),
    activeMs: visit.activeMs,
    mail: { box: "", domain: mail.domain, shape: mail.shape.slice(0, 40), throwaway: false },
    net: { address: vault.fingerprint(`${ballotId}:net:${from.address}`), country: from.country, region: from.region, zone: from.zone, hosting: from.hosting },
    device: { id: vault.fingerprint(`${ballotId}:device:${visit.device ?? `none:${from.address}:${agent}:${visit.look}`}`), look: vault.fingerprint(`${ballotId}:look:${agent}|${visit.look}|${visit.zone}`), zone: visit.zone },
  };
}

const CODE_TEXT = (paper: string) => `Send me news and offers from ${paper} by email. I can stop them at any time.`;
export const optInText = CODE_TEXT;

export interface CodeSent {
  ticket: string;
  to: string;
}
/** Step one: the picks wait, and a code goes to the mailbox. Nothing is counted yet. */
export async function requestCode(b: PublicBallot, email: string, input: VoteInput, options: { optIn: boolean; shared: boolean }): Promise<CodeSent> {
  const { ballot, publication } = b;
  const phase = openPhase(ballot);
  const mail = readMailbox(email);
  if (!mail) throw new Problem("Enter a full email address, like name@example.com.");
  if (isThrowaway(mail.domain)) throw new Problem("Throwaway addresses cannot vote. Use the address you normally use.");
  const checked = checkPicks(b, phase, input);
  const vault = await vaultOf(ballot.workspaceId);
  const emailCode = vault.fingerprint(`${ballot.id}:mail:${mail.box}`);
  const from = await origin();
  try {
    await limit(`code:net:${from.address}`, 300, 3_600);
    const block = neighbourhood(from.address);
    if (block) await limit(`code:block:${block}`, 900, 3_600);
  } catch (e) {
    if (e instanceof TooMany) throw new Problem("Many people are voting from this connection. Try again in a few minutes, or use mobile data.", "limit");
    throw e;
  }
  const { plan } = await planOf(ballot.workspaceId);
  await refuseWhenFull(ballot, plan, phase, emailCode);

  const net = vault.fingerprint(`${ballot.id}:net:${from.address}`);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const link = newToken(24);
  const payload: TicketPayload = { ...checked, optIn: options.optIn ? CODE_TEXT(publication.name) : null, shared: options.shared, trace: traceOf(vault, ballot.id, input.visit, from, (await headers()).get("user-agent") ?? "", mail) };
  const ticket = await withWorkspace(ballot.workspaceId, async (tx) => {
    // Two requests at once for one mailbox take turns, so the limits hold.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ballot.id + emailCode}, 1))`);
    const dayAgo = new Date(Date.now() - 86_400_000);
    const [n] = await tx.select({ all: count(), today: sql<number>`count(*) filter (where ${gte(tickets.sentAt, dayAgo)} and ${tickets.net} = ${net})::int` }).from(tickets).where(and(eq(tickets.ballotId, ballot.id), eq(tickets.phase, phase), eq(tickets.emailCode, emailCode)));
    if (n!.today >= PER_DAY || n!.all >= perBallot(ballot)) throw new Problem(n!.all >= perBallot(ballot) ? "This address has had all its codes for this ballot. Vote on a device that remembers you." : "Five codes went to this address from here today. Look for the newest one in your mail, or try again tomorrow.", "limit");
    // Somebody who asks for codes for other people never types one in. In an office or at a stand most do.
    const [here] = await tx.select({ sent: count(), used: count(tickets.usedAt) }).from(tickets).where(and(eq(tickets.ballotId, ballot.id), eq(tickets.net, net), gte(tickets.sentAt, dayAgo)));
    if (here!.sent >= UNUSED && here!.used * 10 < here!.sent) throw new Problem("Many codes were sent from this connection, and hardly any were used. Try again tomorrow, or use mobile data.", "limit");
    const [row] = await tx.insert(tickets).values({ workspaceId: ballot.workspaceId, ballotId: ballot.id, net, phase, email: vault.sealJson(mail.address, `ticket:${ballot.id}`), emailCode, codeHash: vault.fingerprint(`code:${emailCode}:${code}`), linkHash: sha256(link), payload }).returning({ id: tickets.id });
    return row!.id;
  });
  // Last of all. Requests that are refused for another reason must not use up the mails of the paper, or those of somebody else's mailbox.
  try {
    await limit(`code:box:${mail.box}`, PER_BOX, 86_400);
    await spendMail(ballot.workspaceId, plan);
  } catch (e) {
    await withWorkspace(ballot.workspaceId, (tx) => tx.delete(tickets).where(eq(tickets.id, ticket)));
    if (e instanceof TooMany) throw new Problem("This address has had many codes today. Try again tomorrow.", "limit");
    throw e;
  }
  await sendEmail(mail.address, "code", { code, title: ballot.title, paper: publication.name, phase, link: `${env().APP_URL}/${publication.slug}/${ballot.slug}/confirm?t=${link}`, minutes: CODE_MINUTES }, { workspaceId: ballot.workspaceId, sender: publication.name, replyTo: publication.replyTo ?? undefined, urgent: true });
  await countUp(ballot, publication.timezone, "code_sent");
  return { ticket, to: veiled(mail.address) };
}

const FULL = "This vote is full. The publisher has been told.";
/** Only the free plan ever turns new voters away. Asked here to save a mail, and again when the vote is written. */
async function refuseWhenFull(ballot: Ballot, plan: Plan, phase: "nominate" | "vote", emailCode: string): Promise<void> {
  if (phase !== "vote") return;
  if (plan.stop === null || (await usedVoters(ballot.workspaceId)) < plan.stop) return;
  const [known] = await withWorkspace(ballot.workspaceId, (tx) => tx.select({ id: voters.id }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), eq(voters.emailCode, emailCode))));
  if (!known) throw new Problem(FULL, "limit");
}

export interface Receipt {
  receipt: string;
  /** The newest mark of the public record at this moment. */
  mark: string | null;
  /** Chosen or changed just now. */
  categories: number;
  /** On this voter's ballot in all, from every device. */
  total: number;
  /** Given to a browser that may come back without a code. */
  key: string | null;
}

/** Step two: the code proves the mailbox, and the picks become votes. */
export async function confirmCode(b: PublicBallot, ticketId: string, typed: string): Promise<Receipt> {
  const vault = await vaultOf(b.ballot.workspaceId);
  const code = typed.replace(/\D/g, "");
  const row = await withWorkspace(b.ballot.workspaceId, async (tx) => {
    // The attempt is counted before the code is compared, so parallel guesses cannot get around the limit.
    const [t] = await tx.update(tickets).set({ attempts: sql`${tickets.attempts} + 1` }).where(and(eq(tickets.id, id.parse(ticketId)), eq(tickets.ballotId, b.ballot.id))).returning();
    return t ?? null;
  });
  if (row?.usedAt) throw new Problem("Your choices are already in. They were confirmed with this code or with the button in the mail.", "conflict");
  if (!row || !row.payload || Date.now() - row.sentAt.getTime() > CODE_MINUTES * 60_000) throw new Problem("This code is too old. Ask for a new one.", "conflict");
  if (row.attempts > 5) throw new Problem("Too many wrong codes. Ask for a new one.", "limit");
  if (code.length !== 6 || !sameText(vault.fingerprint(`code:${row.emailCode}:${code}`), row.codeHash)) throw new Problem(row.attempts >= 5 ? "That code is not right. Ask for a new one." : "That code is not right. Look for the newest mail.");
  return redeem(b, row, vault);
}
async function ticketByLink(b: PublicBallot, token: string) {
  const [row] = await withWorkspace(b.ballot.workspaceId, (tx) => tx.select().from(tickets).where(and(eq(tickets.linkHash, sha256(token)), eq(tickets.ballotId, b.ballot.id))));
  if (row?.usedAt) throw new Problem("This link was already used. Your vote is in.", "conflict");
  if (!row?.payload || Date.now() - row.sentAt.getTime() > CODE_MINUTES * 60_000) throw new Problem("This link is too old. Go back to the ballot and ask for a new code.", "conflict");
  return row;
}
export interface Waiting {
  /** Every category with the name that was chosen or typed. */
  choices: { category: string; name: string }[];
  /** The words of the newsletter consent, when the box was ticked. */
  optIn: string | null;
  /** This mailbox has voted here before, so some of its votes would change. */
  before: boolean;
}
/** What is behind the button in the mail. Somebody else can have typed this address, so the reader sees the choices before saying yes to them. */
export async function readLink(b: PublicBallot, token: string): Promise<Waiting> {
  const row = await ticketByLink(b, token);
  const p = row.payload!;
  const [known] = await withWorkspace(b.ballot.workspaceId, (tx) => tx.select({ id: voters.id }).from(voters).where(and(eq(voters.ballotId, b.ballot.id), eq(voters.phase, row.phase), eq(voters.emailCode, row.emailCode))));
  const choices = b.groups.flatMap((g) => g.categories).flatMap((c) => { const name = p.names[c.id] ?? c.nominees.find((n) => n.id === p.picks[c.id])?.name; return name ? [{ category: c.name, name }] : []; });
  return { choices, optIn: p.optIn, before: Boolean(known) };
}
/** The button in the mail does the same as the code. The newsletter box can be cleared there, never ticked. */
export async function confirmLink(b: PublicBallot, token: string, options: { optIn: boolean }): Promise<Receipt> {
  const row = await ticketByLink(b, token);
  return redeem(b, { ...row, payload: { ...row.payload!, optIn: options.optIn ? row.payload!.optIn : null } }, await vaultOf(b.ballot.workspaceId));
}

async function redeem(b: PublicBallot, t: typeof tickets.$inferSelect, vault: Vault): Promise<Receipt> {
  const phase = openPhase(b.ballot);
  if (t.phase !== phase) throw new Problem("Nominations have closed.", "conflict");
  const p = t.payload!;
  const address = vault.openJson<string>(t.email!, `ticket:${b.ballot.id}`);
  const { plan } = await planOf(b.ballot.workspaceId);
  const receipt = await withWorkspace(b.ballot.workspaceId, async (tx) => {
    const used = await tx.update(tickets).set({ usedAt: new Date(), payload: null, email: null }).where(and(eq(tickets.id, t.id), isNull(tickets.usedAt))).returning({ id: tickets.id });
    if (!used.length) throw new Problem("This code was already used. Your vote is in.", "conflict");
    return store(tx, { ...b, phase }, vault, { address, emailCode: t.emailCode, stop: plan.stop }, p, p.shared);
  });
  await noteVote(b, phase, receipt.isNew);
  return receipt;
}

/** A browser that is remembered votes without a new code. */
export async function voteAgain(b: PublicBallot, key: string, input: VoteInput): Promise<Receipt> {
  const phase = openPhase(b.ballot);
  const checked = checkPicks(b, phase, input);
  const from = await origin();
  await limit(`again:net:${from.address}`, 1_200, 3_600);
  await limit(`again:key:${key}`, 60, 3_600);
  const vault = await vaultOf(b.ballot.workspaceId);
  const receipt = await withWorkspace(b.ballot.workspaceId, async (tx) => {
    const voter = await voterByKey(tx, b.ballot.id, key, phase);
    if (!voter) throw new Problem("We do not remember this browser. Vote with your email address.", "forbidden");
    return store(tx, { ...b, phase }, vault, { voterId: voter.id }, { ...checked, optIn: null, trace: traceOf(vault, b.ballot.id, input.visit, from, (await headers()).get("user-agent") ?? "", { domain: "", shape: "" }) }, true);
  });
  await noteVote(b, phase, false);
  return receipt;
}

const receiptCode = () => { const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; const one = () => letters[randomInt(letters.length)]!; const four = () => one() + one() + one() + one(); return `${four()}-${four()}-${four()}`; };

type Who = { address: string; emailCode: string; stop: number | null } | { voterId: string };
async function store(tx: Tx, b: Open, vault: Vault, who: Who, p: Pick<TicketPayload, "picks" | "names" | "optIn" | "trace">, forgetful: boolean): Promise<Receipt & { isNew: boolean }> {
  const { ballot, publication, phase } = b;
  // Holds the ballot open until this vote is written. When the calendar closes it, it waits for us, or we come too late.
  if (openPhase(await hold(tx, ballot, "share")) !== phase) throw new Problem("Nominations have closed.", "conflict");
  let voter: { id: string; receipt: string };
  let isNew = false;
  if ("voterId" in who) {
    const [row] = await tx.select({ id: voters.id, receipt: voters.receipt }).from(voters).where(eq(voters.id, who.voterId));
    voter = row!;
  } else {
    if (phase === "vote" && who.stop !== null) {
      // The free plan ends at a fixed number. One vote after the other is written, so that the last place is given once.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ballot.workspaceId}, 4))`);
      const [known] = await tx.select({ id: voters.id }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, phase), eq(voters.emailCode, who.emailCode)));
      if (!known && (await votersThisYear(tx)) >= who.stop) throw new Problem(FULL, "limit");
    }
    const [row] = await tx
      .insert(voters)
      .values({ workspaceId: ballot.workspaceId, ballotId: ballot.id, phase, email: vault.sealJson(who.address, `voter:${ballot.id}`), emailCode: who.emailCode, receipt: receiptCode(), trace: { ...p.trace, mail: { ...p.trace.mail, box: who.emailCode } }, country: p.trace.net.country, region: p.trace.net.region, optInAt: p.optIn ? new Date() : null, optInText: p.optIn })
      .onConflictDoNothing()
      .returning({ id: voters.id, receipt: voters.receipt });
    if (row) [voter, isNew] = [row, true];
    else {
      const [known] = await tx.select({ id: voters.id, receipt: voters.receipt }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, phase), eq(voters.emailCode, who.emailCode)));
      if (!known) throw new Error("voter vanished");
      voter = known;
      if (p.optIn) await tx.update(voters).set({ optInAt: new Date(), optInText: p.optIn }).where(and(eq(voters.id, voter.id), isNull(voters.optInAt)));
    }
  }
  const day = phase === "vote" && ballot.rules.frequency === "daily" ? dayIn(publication.timezone) : ONCE;
  // Nominations of one ballot are written one after the other, so a name cannot vanish while somebody else is choosing it.
  if (phase === "nominate") await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ballot.id}, 5))`);
  const chosen = phase === "vote" ? p.picks : await nominate(tx, ballot, p.names);
  const before = phase === "nominate" ? (await tx.select({ n: picks.nomineeId }).from(picks).where(eq(picks.voterId, voter.id))).map((x) => x.n) : [];
  const rows = Object.entries(chosen).map(([categoryId, nomineeId]) => ({ workspaceId: ballot.workspaceId, ballotId: ballot.id, voterId: voter.id, categoryId, nomineeId, day }));
  if (rows.length) await tx.insert(picks).values(rows).onConflictDoUpdate({ target: [picks.voterId, picks.categoryId, picks.day], set: { nomineeId: sql`excluded.nominee_id`, createdAt: new Date() } });
  // A reader who changes a nomination takes the old name along, unless somebody else wants it. One reader can so never leave more than one name in a category.
  if (before.length) await tx.delete(nominees).where(and(inArray(nominees.id, before), eq(nominees.status, "proposed"), eq(nominees.source, "reader"), sql`not exists (select from picks p where p.nominee_id = ${nominees.id})`, sql`not exists (select from orders o where o.nominee_id = ${nominees.id})`, isNull(nominees.shopId)));
  const mark = await lastMark(tx, ballot.id);
  let key: string | null = null;
  if (!forgetful) {
    key = newToken(24);
    await tx.insert(voterKeys).values({ keyHash: sha256(key), workspaceId: ballot.workspaceId, ballotId: ballot.id, voterId: voter.id });
  }
  const [all] = await tx.select({ n: count() }).from(picks).where(and(eq(picks.voterId, voter.id), eq(picks.day, day)));
  return { receipt: voter.receipt, mark: mark && shortMark(mark.mark), categories: rows.length, total: all!.n, key, isNew };
}

/** Typed names become nominees that wait for the staff. A name that is already there is used again. */
async function nominate(tx: Tx, ballot: Ballot, names: Record<string, string>): Promise<Record<string, string>> {
  const chosen: Record<string, string> = {};
  for (const [categoryId, name] of Object.entries(names)) {
    const key = nameKey(name);
    const find = async () => (await tx.select({ id: nominees.id }).from(nominees).where(and(eq(nominees.categoryId, categoryId), eq(nominees.nameKey, key), inArray(nominees.status, ["proposed", "approved"]))))[0];
    let hit = await find();
    if (!hit) {
      const [barred] = await tx.select({ id: nominees.id }).from(nominees).where(and(eq(nominees.categoryId, categoryId), eq(nominees.nameKey, key), eq(nominees.removedBy, "fairest"))).limit(1);
      if (barred) continue;
      // A name that staff merged into another keeps leading there.
      const [merged] = await tx.select({ id: nominees.mergedInto }).from(nominees).where(and(eq(nominees.categoryId, categoryId), eq(nominees.nameKey, key), eq(nominees.status, "merged"))).limit(1);
      if (merged?.id) hit = { id: merged.id };
    }
    if (!hit) {
      const [added] = await tx.insert(nominees).values({ workspaceId: ballot.workspaceId, ballotId: ballot.id, categoryId, name, nameKey: key, status: "proposed", source: "reader" }).onConflictDoNothing().returning({ id: nominees.id });
      hit = added ?? (await find());
    }
    if (hit) chosen[categoryId] = hit.id;
  }
  return chosen;
}

async function noteVote(b: PublicBallot, phase: "nominate" | "vote", isNew: boolean): Promise<void> {
  await countUp(b.ballot, b.publication.timezone, "vote_confirmed");
  if (!isNew || phase !== "vote") return;
  const [n] = await withWorkspace(b.ballot.workspaceId, (tx) => tx.select({ n: sql<number>`count(*)::int` }).from(sql`(select 1 from voters where ballot_id = ${b.ballot.id} and phase = 'vote' limit 26) x`));
  if (n!.n === 25) await track("voters_25", { workspaceId: b.ballot.workspaceId });
}

// ---- The browser that comes back ----

const cookieName = (ballotId: string, phase: string) => `${env().APP_URL.startsWith("https://") ? "__Host-" : ""}fr_${phase === "vote" ? "v" : "n"}_${ballotId.slice(0, 8)}`;
export async function keepKey(ballotId: string, phase: string, key: string | null, embedded: boolean): Promise<void> {
  const secure = env().APP_URL.startsWith("https://");
  const jar = await cookies();
  // Inside a publisher's page the cookie belongs to that page only.
  const cross = secure && embedded ? ({ sameSite: "none", partitioned: true } as const) : ({ sameSite: "lax" } as const);
  jar.set(cookieName(ballotId, phase), key ?? "", { httpOnly: true, secure, path: "/", maxAge: key ? 120 * 86_400 : 0, ...cross });
}
export const readKey = async (ballotId: string, phase: string) => (await cookies()).get(cookieName(ballotId, phase))?.value ?? null;

async function voterByKey(tx: Tx, ballotId: string, key: string, phase: "nominate" | "vote") {
  const [row] = await tx.select({ id: voters.id, receipt: voters.receipt, email: voters.email }).from(voterKeys).innerJoin(voters, eq(voters.id, voterKeys.voterId)).where(and(eq(voterKeys.keyHash, sha256(key)), eq(voterKeys.ballotId, ballotId), eq(voters.phase, phase)));
  return row ?? null;
}
/** Who this browser voted as, and what it chose. Only ever sent back to that browser. */
export async function knownVoter(b: PublicBallot, phase: "nominate" | "vote"): Promise<{ who: string; receipt: string; picks: Record<string, string>; votedToday: boolean } | null> {
  const key = await readKey(b.ballot.id, phase);
  if (!key) return null;
  const vault = await vaultOf(b.ballot.workspaceId);
  return withWorkspace(b.ballot.workspaceId, async (tx) => {
    const v = await voterByKey(tx, b.ballot.id, key, phase);
    if (!v?.email) return null;
    const own = await tx.select({ c: picks.categoryId, n: picks.nomineeId, day: picks.day }).from(picks).where(eq(picks.voterId, v.id)).orderBy(picks.day);
    const today = dayIn(b.publication.timezone);
    const daily = phase === "vote" && b.ballot.rules.frequency === "daily";
    return { who: veiled(vault.openJson<string>(v.email, `voter:${b.ballot.id}`)), receipt: v.receipt, picks: Object.fromEntries(own.map((x) => [x.c, x.n])), votedToday: daily ? own.some((x) => x.day === today) : own.length > 0 };
  });
}
export async function forgetBrowser(b: PublicBallot, embedded: boolean): Promise<void> {
  for (const phase of ["nominate", "vote"] as const) {
    const key = await readKey(b.ballot.id, phase);
    if (!key) continue;
    await withWorkspace(b.ballot.workspaceId, (tx) => tx.delete(voterKeys).where(eq(voterKeys.keyHash, sha256(key))));
    await keepKey(b.ballot.id, phase, null, embedded);
  }
}

/** Approved names close to what a reader is typing. */
export function suggest(b: PublicBallot, categoryId: string, typed: string): string[] {
  const c = b.groups.flatMap((g) => g.categories).find((x) => x.id === categoryId);
  return c ? similar(typed, c.nominees).map((n) => n.name) : [];
}

/** Anyone with a receipt number may ask. The answer never says what was chosen. */
export async function checkReceipt(b: PublicBallot, typed: string): Promise<"unknown" | "received" | "counted" | "held" | "not_counted"> {
  const from = await origin();
  await limit(`receipt:${from.address}`, 60, 3_600);
  const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(?=.)/g, "$1-");
  const [v] = await withWorkspace(b.ballot.workspaceId, (tx) => tx.select({ status: voters.status, decision: voters.decision }).from(voters).where(and(eq(voters.ballotId, b.ballot.id), eq(voters.receipt, code))));
  if (!v) return "unknown";
  if (!b.ballot.finishedAt) return "received";
  const final = v.decision === "keep" ? "counted" : v.decision === "aside" ? "aside" : v.status;
  return final === "counted" ? "counted" : final === "check" ? "held" : "not_counted";
}

// ---- Second looks ----

const lookSign = (voterId: string) => createHmac("sha256", env().DATA_KEY ?? "dev").update(`look:${voterId}`).digest("base64url").slice(0, 32);
export const lookLink = (voterId: string) => `${env().APP_URL}/look?v=${voterId}&s=${lookSign(voterId)}`;
export async function readLookLink(voterId: string, given: string) {
  if (!z.uuid().safeParse(voterId).success || !sameText(given, lookSign(voterId))) return null;
  const db = await database();
  const [row] = await db.execute(sql`select v.id, v.ballot_id, v.workspace_id, v.look_asked_at, v.look_answered_at, b.title, b.finished_at, p.name as paper from voters v join ballots b on b.id = v.ballot_id join publications p on p.id = b.publication_id where v.id = ${voterId}`).then(listOf<{ id: string; ballot_id: string; workspace_id: string; look_asked_at: string | null; look_answered_at: string | null; title: string; finished_at: string | null; paper: string }>);
  return row?.look_asked_at ? row : null;
}
export async function answerLook(voterId: string, given: string, yes: boolean): Promise<void> {
  const row = await readLookLink(voterId, given);
  if (!row) throw new Problem("This link is not valid.", "not_found");
  if (row.finished_at) throw new Problem("The count is finished, so this answer came too late. Thank you anyway.", "conflict");
  await withWorkspace(row.workspace_id, (tx) => tx.update(voters).set({ lookAnsweredAt: new Date(), lookAnswer: yes }).where(eq(voters.id, voterId)));
}
/** The built-in database answers with { rows }, a server with a list. */
export const listOf = <T>(result: unknown): T[] => (Array.isArray(result) ? [...result] : (result as { rows: T[] }).rows) as T[];
