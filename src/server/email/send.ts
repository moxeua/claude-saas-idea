import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { after } from "next/server";
import { database, type Database, type Tx } from "../db/client";
import { emails } from "../db/schema";
import { env } from "../env";
import { report } from "../errors";
import { renderMail, type Mail } from "./layout";
import { templates, type TemplateName } from "./templates";

interface SendOptions {
  workspaceId?: string | null;
  replyTo?: string;
  /** Shown as the sender, such as the paper a vote belongs to. The address stays ours. */
  sender?: string;
  /** Codes go before everything else. */
  urgent?: boolean;
  /** The same key is only ever sent once. */
  dedupeKey?: string;
}
type Data<T extends TemplateName> = Parameters<(typeof templates)[T]>[0];
type Row = typeof emails.$inferSelect;

/** Stores the email first, then sends it, so a provider outage loses nothing. False: this one was stored before. */
export async function sendEmail<T extends TemplateName>(to: string, template: T, data: Data<T>, options: SendOptions = {}): Promise<boolean> {
  return (await sendMany(template, [{ to, data, options }])) > 0;
}

/** What people typed can look like a web address, and mail programs turn that into a link. An empty character after the dot stops them. */
const OURS = new Set(["link", "url", "payment", "code", "unsubscribe", "email", "from", "message"]);
const blunt = (v: unknown): unknown => (typeof v === "string" ? v.replace(/([\p{L}\p{N}])\.(?=\p{L}{2,})/gu, "$1.\u200b") : Array.isArray(v) ? v.map(blunt) : v);
const harmless = <D>(data: D): D => Object.fromEntries(Object.entries(data as object).map(([k, v]) => [k, OURS.has(k) ? v : blunt(v)])) as D;

type Letter<T extends TemplateName> = { to: string; data: Data<T>; options?: SendOptions };
/** Stores many at once. They leave in batches of a hundred, codes first. */
export async function sendMany<T extends TemplateName>(template: T, list: Letter<T>[]): Promise<number> {
  const stored = await storeMails(await database(), template, list);
  if (stored) sendStored();
  return stored;
}
/** They leave once the answer is out. */
export const sendStored = () => afterwards(async () => void (await flushEmails()));
/** Only stores them, so that a mail and what it is about are written together or not at all. Call `sendStored` once the transaction is over. */
export async function storeMails<T extends TemplateName>(db: Database | Tx, template: T, list: Letter<T>[]): Promise<number> {
  const make = templates[template] as unknown as (d: Data<T>) => Mail;
  let stored = 0;
  for (let i = 0; i < list.length; i += 500) {
    const rows = await db
      .insert(emails)
      .values(list.slice(i, i + 500).map(({ to, data, options = {} }) => {
        const mail = renderMail(make(harmless(data)));
        return { recipient: to, template, subject: mail.subject, html: mail.html, body: mail.body, replyTo: options.replyTo ?? null, sender: options.sender ?? null, urgent: options.urgent ?? false, workspaceId: options.workspaceId ?? null, dedupeKey: options.dedupeKey ?? null };
      }))
      .onConflictDoNothing({ target: emails.dedupeKey })
      .returning({ id: emails.id });
    stored += rows.length;
  }
  return stored;
}

/** Runs once the reader has the answer. Outside a request, such as in a job, it runs at once. */
function afterwards(run: () => Promise<void>): void {
  const safe = () => run().catch((e) => report(e, "mail"));
  try {
    after(safe);
  } catch {
    pending.add(safe().finally(() => void pending.clear()));
  }
}
const pending = new Set<Promise<void>>();
/** Lets a job or a test wait for the mail that it caused. */
export const mailSettled = async () => void (await Promise.all(pending));

/** "Harborton Courier" <vote@...>. Quotes and line breaks could change the header, so they go. */
export const withSender = (name: string, from: string) => `"${name.replace(/["\\<>\r\n]/g, "").trim().slice(0, 60)}" <${/<([^>]+)>/.exec(from)?.[1] ?? from}>`;

const BATCH = 100;
let flushing: Promise<number> | null = null;
/** One sender at a time per server. A second caller waits for the running one, then checks again. */
export async function flushEmails(now = () => new Date()): Promise<number> {
  while (flushing) await flushing;
  flushing = flush(now).finally(() => (flushing = null));
  return flushing;
}

async function flush(now: () => Date): Promise<number> {
  const db = await database();
  let sent = 0;
  for (let round = 0; round < 100; round++) {
    // Another server may be sending too. A row it holds is skipped here.
    const rows = await db.transaction(async (tx) => {
      // A row that was taken but not finished within two minutes is tried again.
      const free = await tx.select({ id: emails.id }).from(emails).where(and(eq(emails.status, "queued"), sql`(${emails.sentAt} is null or ${emails.sentAt} < ${new Date(now().getTime() - 120_000)})`)).orderBy(sql`${emails.urgent} desc`, asc(emails.createdAt)).limit(BATCH).for("update", { skipLocked: true });
      if (!free.length) return [];
      return tx.update(emails).set({ attempts: sql`${emails.attempts} + 1`, sentAt: now() }).where(inArray(emails.id, free.map((r) => r.id))).returning();
    });
    if (!rows.length) return sent;
    const wait = await deliver(rows);
    if (wait === null) return sent;
    sent += rows.length;
    if (wait) await new Promise((r) => setTimeout(r, wait));
  }
  return sent;
}

/** Sends up to a hundred. Returns how long to pause, or null to stop trying for now. */
async function deliver(rows: Row[]): Promise<number | null> {
  const db = await database();
  const { RESEND_API_KEY, EMAIL_FROM, LOCAL_MAIL_DIR } = env();
  if (!RESEND_API_KEY) {
    if (LOCAL_MAIL_DIR) {
      await mkdir(LOCAL_MAIL_DIR, { recursive: true });
      for (const [i, m] of rows.entries()) await writeFile(join(LOCAL_MAIL_DIR, `${Date.now()}${String(i).padStart(3, "0")}-${m.template}-${m.recipient.replace(/[^\w.@+-]/g, "_")}.html`), `<!-- ${m.subject.replaceAll("--", "")} -->\n${m.html}`);
    }
    await db.update(emails).set({ status: "held", error: "No email provider is connected.", sentAt: null }).where(inArray(emails.id, rows.map((r) => r.id)));
    return 0;
  }
  const again = (list: Row[], error: string) => db.update(emails).set({ status: sql`case when ${emails.attempts} >= 6 then 'failed' else 'queued' end`, error, sentAt: new Date(Date.now() - 60_000) }).where(inArray(emails.id, list.map((r) => r.id)));
  let res: Response;
  let text: string;
  try {
    res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": `${rows[0]!.id}-${rows.length}-${rows[0]!.attempts}` },
      body: JSON.stringify(rows.map((m) => ({ from: m.sender ? withSender(m.sender, EMAIL_FROM) : EMAIL_FROM, to: [m.recipient], subject: m.subject, html: m.html, text: m.body, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }))),
      signal: AbortSignal.timeout(15_000),
    });
    text = await res.text();
  } catch (e) {
    await again(rows, e instanceof Error ? e.message : String(e));
    return null;
  }
  if (res.ok) {
    const ids = ((JSON.parse(text) as { data?: { id: string }[] }).data ?? []).map((d) => d.id);
    // The text can hold codes and sign-in links, so it is not kept once it is sent. Of a voter's mail nothing is left that names them.
    await db.execute(sql`update emails set status = 'sent', sent_at = now(), html = '', body = '', recipient = case when template in ('code', 'look') then '' else recipient end, subject = case when template in ('code', 'look') then '' else subject end, error = null, provider_id = x.pid from (values ${sql.join(rows.map((r, i) => sql`(${r.id}::uuid, ${ids[i] ?? null}::text)`), sql`, `)}) as x(id, pid) where emails.id = x.id`);
    return 0;
  }
  const error = `${res.status} ${text.slice(0, 200)}`;
  if (res.status === 429) {
    // Not the mail's fault, so it does not use up an attempt.
    await db.update(emails).set({ status: "queued", attempts: sql`greatest(${emails.attempts} - 1, 0)`, error, sentAt: null }).where(inArray(emails.id, rows.map((r) => r.id)));
    return 1000;
  }
  if (res.status >= 500) {
    await again(rows, error);
    return null;
  }
  // One bad address can spoil a batch. Halves find it, and only that one fails.
  if (rows.length > 1) {
    const half = Math.ceil(rows.length / 2);
    await deliver(rows.slice(0, half));
    await deliver(rows.slice(half));
    return 0;
  }
  await db.update(emails).set({ status: "failed", error, sentAt: null }).where(eq(emails.id, rows[0]!.id));
  return 0;
}

/** Called by the regular job for emails that did not go out the first time. */
export async function retryEmails(now = new Date()): Promise<number> {
  const db = await database();
  const [old] = await db.select({ id: emails.id }).from(emails).where(and(eq(emails.status, "queued"), lt(emails.createdAt, new Date(now.getTime() - 30_000)))).limit(1);
  return old ? flushEmails(() => now) : 0;
}
export const emailConnected = () => Boolean(env().RESEND_API_KEY);
