import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { phaseOf } from "@/lib/ballot";
import { longDate, moment } from "@/lib/dates";
import { PLANS, usd } from "@/lib/plans";
import { database, withWorkspace } from "../db/client";
import { authTokens, ballots, emails, events, facts, invites, memberships, nominees, publications, rateLimits, readyBallots, rises, sessions, shops, supportMessages, tickets, users, voterKeys, voters, workspaces, advertisers } from "../db/schema";
import { retryEmails, sendEmail } from "../email/send";
import { env } from "../env";
import { causeOf, report } from "../errors";
import { cloudRangesAge, refreshCloudRanges } from "../network";
import { advance } from "./ballots";
import { judgeBallot } from "./count";
import { waitingFor } from "./selling";
import { stopTipsLink } from "./support";
import { ownerEmails, warnAboutLimit } from "./usage";

const DAY = 86_400_000;
type Running = { ballot: typeof ballots.$inferSelect; publication: typeof publications.$inferSelect };

/**
 * Everything that happens without a person. Each step can run twice without doing anything twice, so the
 * schedule does not have to be exact. The frequent part moves ballots along; the daily part writes tips and tidies up.
 */
export async function runJobs(now = new Date()): Promise<Record<string, number>> {
  const db = await database();
  const done = { moved: 0, judged: 0, mails: 0, tips: 0, purged: 0, ranges: 0, errors: 0 };
  const problems: string[] = [];
  const guard = async (run: () => Promise<number>, key: Exclude<keyof typeof done, "errors">) => {
    try {
      done[key] += await run();
    } catch (e) {
      done.errors++;
      problems.push(`${STEP_NAMES[key]}: ${causeOf(e).slice(0, 200)}`);
      await report(e, "jobs");
    }
  };
  // Codes that did not go out come before everything else.
  await guard(() => retryEmails(now), "mails");
  const running = await db.select({ ballot: ballots, publication: publications }).from(ballots).innerJoin(publications, eq(publications.id, ballots.publicationId)).innerJoin(workspaces, eq(workspaces.id, ballots.workspaceId)).where(and(isNotNull(ballots.publishedAt), isNull(ballots.winnersAt), isNull(ballots.practiceOf), isNull(ballots.removedAt), isNull(workspaces.suspendedAt)));
  for (const r of running) await guard(() => move(r, now), "moved");
  for (const r of running) await guard(() => look(r, now), "judged");
  for (const r of running) await guard(() => tell(r, now), "mails");
  const all = await db.select().from(workspaces).where(isNull(workspaces.suspendedAt));
  for (const w of all) await guard(() => tips(w, now), "tips");
  for (const w of all) await guard(() => money(w, now), "mails");
  await guard(() => purge(now), "purged");
  await guard(async () => { const age = await cloudRangesAge(); return process.env.VITEST || env().LOCAL_MAIL_DIR || (age && now.getTime() - age.getTime() < 7 * DAY) ? 0 : refreshCloudRanges(); }, "ranges");
  await guard(() => retryEmails(now), "mails");
  // The owner's desk shows when this last ran, and what went wrong.
  const run: LastRun = { at: new Date().toISOString(), done, problems: problems.slice(0, 10) };
  await db.insert(facts).values({ key: "jobs", payload: run }).onConflictDoUpdate({ target: facts.key, set: { payload: run, updatedAt: new Date() } });
  return done;
}
const STEP_NAMES = { moved: "Opening and closing ballots", judged: "Checking voters", mails: "Mail", tips: "Tips and reminders", purged: "Deleting old data", ranges: "Addresses of hosting companies" } as const;
export interface LastRun {
  at: string;
  done: Record<string, number>;
  problems: string[];
}

/** Opens and closes ballots by date. A poll that closed also shows its result. */
async function move(r: Running, now: Date): Promise<number> {
  let n = 0;
  for (let i = 0; i < 4 && (await advance(r.ballot, r.publication, now)); i++) {
    n++;
    const [fresh] = await (await database()).select().from(ballots).where(eq(ballots.id, r.ballot.id));
    r.ballot = fresh!;
  }
  return n;
}

/** Judges a running vote again when new voters came. */
async function look(r: Running, now: Date): Promise<number> {
  if (phaseOf(r.ballot, now) !== "vote") return 0;
  if (r.ballot.judgedAt && now.getTime() - r.ballot.judgedAt.getTime() < 9 * 60_000) return 0;
  const [newer] = await withWorkspace(r.ballot.workspaceId, (tx) => tx.select({ id: voters.id }).from(voters).where(and(eq(voters.ballotId, r.ballot.id), eq(voters.phase, "vote"), r.ballot.judgedAt ? gt(voters.createdAt, r.ballot.judgedAt) : undefined)).limit(1));
  if (!newer) return 0;
  await judgeBallot(r.ballot, now);
  await warnAboutLimit(r.ballot.workspaceId, now);
  return 1;
}

/** Mails that follow from where a ballot is. */
async function tell(r: Running, now: Date): Promise<number> {
  const { ballot, publication } = r;
  const phase = phaseOf(ballot, now);
  const zone = publication.timezone;
  const owners = await ownerEmails(ballot.workspaceId);
  const voterCount = async () => (await withWorkspace(ballot.workspaceId, (tx) => tx.select({ n: sql<number>`count(*)::int` }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote")))))[0]!.n;
  let n = 0;
  for (const o of owners) {
    const opts = (key: string) => ({ workspaceId: ballot.workspaceId, dedupeKey: `${key}:${ballot.id}:${o.id}` });
    if (phase === "tidy" && !ballot.namesReadyAt) {
      const [names] = await withWorkspace(ballot.workspaceId, (tx) => tx.select({ n: sql<number>`count(*)::int` }).from(nominees).where(and(eq(nominees.ballotId, ballot.id), eq(nominees.status, "proposed"))));
      n += Number(await sendEmail(o.email, "tidyNow", { title: ballot.title, ballotId: ballot.id, names: names!.n, opens: moment(ballot.voteFrom!, zone) }, opts("tidy")));
      if (now >= ballot.voteFrom!) n += Number(await sendEmail(o.email, "tidyLate", { title: ballot.title, ballotId: ballot.id }, opts("late")));
    }
    const left = ballot.voteUntil!.getTime() - now.getTime();
    // Short votes do not get a "three days left" on their first day.
    if (phase === "vote" && ballot.kind === "ballot" && left < 3 * DAY && left > DAY && ballot.voteUntil!.getTime() - ballot.voteFrom!.getTime() > 5 * DAY) n += Number(await sendEmail(o.email, "closingSoon", { title: ballot.title, url: `${env().APP_URL}/${publication.slug}/${ballot.slug}`, closes: moment(ballot.voteUntil!, zone), ballotId: ballot.id, voters: await voterCount() }, opts(`closing-${ballot.voteUntil!.getTime()}`)));
    if (phase === "settle" && ballot.closedAt && ballot.kind === "ballot") {
      const [held] = await withWorkspace(ballot.workspaceId, (tx) => tx.select({ n: sql<number>`count(*)::int` }).from(voters).where(and(eq(voters.ballotId, ballot.id), eq(voters.phase, "vote"), eq(voters.status, "check"), isNull(voters.decision))));
      const [rose] = await withWorkspace(ballot.workspaceId, (tx) => tx.select({ n: sql<number>`count(*)::int` }).from(rises).where(and(eq(rises.ballotId, ballot.id), eq(rises.kind, "rise"))));
      n += Number(await sendEmail(o.email, "closed", { title: ballot.title, ballotId: ballot.id, voters: await voterCount(), held: held!.n, rises: rose!.n }, opts("closed")));
    }
  }
  return n;
}

/** The few tips for new accounts. Each has an end date, so nobody gets an old one after a pause. */
async function tips(w: typeof workspaces.$inferSelect, now: Date): Promise<number> {
  const db = await database();
  const people = await db.select({ id: users.id, email: users.email, name: users.name }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.workspaceId, w.id), eq(memberships.role, "owner"), eq(users.tipsOptOut, false), isNotNull(users.emailVerifiedAt)));
  if (!people.length) return 0;
  const own = await db.select().from(ballots).where(eq(ballots.workspaceId, w.id));
  const real = own.filter((b) => !b.practiceOf && b.kind === "ballot").sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const age = (d: Date) => now.getTime() - d.getTime();
  let n = 0;
  for (const p of people) {
    const opts = (key: string) => ({ workspaceId: w.id, dedupeKey: `${key}:${p.id}` });
    const unsubscribe = stopTipsLink(p.id);
    if (!own.length && age(w.createdAt) > 2 * DAY && age(w.createdAt) < 8 * DAY) n += Number(await sendEmail(p.email, "noBallot", { name: p.name, unsubscribe }, opts(`no-ballot:${w.id}`)));
    const first = real[0];
    const practised = own.some((b) => b.practiceOf) || real.some((b) => b.winnersAt);
    if (first && !practised && age(first.createdAt) > 2 * DAY && age(first.createdAt) < 8 * DAY) n += Number(await sendEmail(p.email, "tryPractice", { name: p.name, title: first.title, ballotId: first.id, unsubscribe }, opts(`practice:${w.id}`)));
    for (const b of real) {
      if (!b.winnersAt || age(b.winnersAt) < 304 * DAY || age(b.winnersAt) > 334 * DAY || real.some((x) => x.copiedFrom === b.id || x.createdAt > b.winnersAt!)) continue;
      n += Number(await sendEmail(p.email, "nextYear", { name: p.name, title: b.title, ballotId: b.id, unsubscribe }, opts(`next:${b.id}`)));
    }
  }
  // Once a day at most, and only when something new came in.
  const wait = await waitingFor(w.id, new Date(now.getTime() - DAY));
  if (wait.claims || wait.orders) for (const o of await ownerEmails(w.id)) n += Number(await sendEmail(o.email, "waiting", wait, { workspaceId: w.id, dedupeKey: `waiting:${o.id}:${now.toISOString().slice(0, 10)}` }));
  return n;
}

async function money(w: typeof workspaces.$inferSelect, now: Date): Promise<number> {
  if (w.billingStatus !== "active" || w.billingInterval !== "year" || w.cancelsAt || !w.periodEndsAt) return 0;
  const left = w.periodEndsAt.getTime() - now.getTime();
  if (left > 14 * DAY || left < 3 * DAY) return 0;
  let n = 0;
  for (const o of await ownerEmails(w.id)) n += Number(await sendEmail(o.email, "renews", { plan: PLANS[w.plan].name, on: longDate(w.periodEndsAt), amount: usd(PLANS[w.plan].yearly) }, { workspaceId: w.id, dedupeKey: `renews:${w.id}:${w.periodEndsAt.toISOString().slice(0, 10)}:${o.id}` }));
  return n;
}

/** What we promise to delete, deleted. */
export async function purge(now: Date): Promise<number> {
  const db = await database();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(authTokens).where(lt(authTokens.expiresAt, ago(7)));
  await db.delete(invites).where(and(isNull(invites.acceptedAt), lt(invites.expiresAt, ago(30))));
  await db.delete(readyBallots).where(lt(readyBallots.expiresAt, now));
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, ago(2)));
  await db.delete(emails).where(and(ne(emails.status, "queued"), lt(emails.createdAt, ago(400))));
  await db.update(emails).set({ html: "", body: "" }).where(and(ne(emails.status, "queued"), lt(emails.createdAt, ago(2)), ne(emails.html, "")));
  await db.delete(emails).where(and(inArray(emails.template, ["code", "look"]), lt(emails.createdAt, ago(2))));
  await db.delete(events).where(lt(events.createdAt, ago(400)));
  await db.delete(supportMessages).where(and(eq(supportMessages.status, "closed"), lt(supportMessages.createdAt, ago(365))));
  // Votes that were never confirmed are forgotten the next day. The row stays, because it counts the codes sent.
  await db.update(tickets).set({ payload: null, email: null, net: null }).where(and(or(isNotNull(tickets.payload), isNotNull(tickets.net)), lt(tickets.sentAt, ago(1))));
  await db.delete(shops).where(and(isNull(shops.confirmedAt), lt(shops.createdAt, ago(14))));
  // Half a year after the winners, everything that could lead back to a voter goes. The numbers stay.
  const old = await db.select({ id: ballots.id }).from(ballots).where(and(isNull(ballots.purgedAt), or(lt(ballots.winnersAt, ago(180)), and(isNotNull(ballots.voteUntil), lt(ballots.voteUntil, ago(270))))));
  if (!old.length) return 0;
  const ids = old.map((b) => b.id);
  await db.update(voters).set({ email: sql`case when ${voters.optInAt} is null then null else ${voters.email} end`, emailCode: null, trace: null, country: null, region: null }).where(inArray(voters.ballotId, ids));
  await db.delete(tickets).where(inArray(tickets.ballotId, ids));
  await db.delete(voterKeys).where(inArray(voterKeys.ballotId, ids));
  await db.update(advertisers).set({ names: null }).where(inArray(advertisers.ballotId, ids));
  await db.update(ballots).set({ purgedAt: now }).where(inArray(ballots.id, ids));
  return ids.length;
}
