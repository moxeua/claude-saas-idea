import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { and, eq, lt, sql } from "drizzle-orm";
import { database } from "../db/client";
import { emails } from "../db/schema";
import { env } from "../env";
import { renderMail, type Mail } from "./layout";
import { templates, type TemplateName } from "./templates";

interface SendOptions {
  workspaceId?: string | null;
  replyTo?: string;
  /** The same key is only ever sent once. */
  dedupeKey?: string;
}

/** Stores the email first, then tries to send it, so a provider outage loses nothing. */
export async function sendEmail<T extends TemplateName>(to: string, template: T, data: Parameters<(typeof templates)[T]>[0], options: SendOptions = {}): Promise<void> {
  const mail = renderMail((templates[template] as unknown as (d: typeof data) => Mail)(data));
  const db = await database();
  const [row] = await db
    .insert(emails)
    .values({ recipient: to, template, subject: mail.subject, html: mail.html, body: mail.body, replyTo: options.replyTo ?? null, workspaceId: options.workspaceId ?? null, dedupeKey: options.dedupeKey ?? null })
    .onConflictDoNothing({ target: emails.dedupeKey })
    .returning({ id: emails.id });
  if (row) await deliver(row.id);
}

async function deliver(id: string): Promise<void> {
  const db = await database();
  const [mail] = await db.update(emails).set({ attempts: sql`${emails.attempts} + 1` }).where(and(eq(emails.id, id), eq(emails.status, "queued"))).returning();
  if (!mail) return;
  const { RESEND_API_KEY, EMAIL_FROM, LOCAL_MAIL_DIR } = env();
  if (!RESEND_API_KEY) {
    if (LOCAL_MAIL_DIR) {
      await mkdir(LOCAL_MAIL_DIR, { recursive: true });
      await writeFile(join(LOCAL_MAIL_DIR, `${Date.now()}-${mail.template}-${mail.recipient.replace(/[^\w.@+-]/g, "_")}.html`), `<!-- ${mail.subject.replaceAll("--", "")} -->\n${mail.html}`);
    }
    await db.update(emails).set({ status: "held", error: "No email provider is connected." }).where(eq(emails.id, id));
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": id },
      body: JSON.stringify({ from: EMAIL_FROM, to: [mail.recipient], subject: mail.subject, html: mail.html, text: mail.body, ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${text.slice(0, 200)}`), { permanent: res.status >= 400 && res.status < 500 && res.status !== 429 });
    // The text can hold sign-in links, so it is not kept once it is sent.
    await db.update(emails).set({ status: "sent", sentAt: new Date(), html: "", body: "", error: null, providerId: (JSON.parse(text) as { id?: string }).id ?? null }).where(eq(emails.id, id));
  } catch (e) {
    const permanent = (e as { permanent?: boolean }).permanent || mail.attempts >= 5;
    await db.update(emails).set({ status: permanent ? "failed" : "queued", error: e instanceof Error ? e.message : String(e) }).where(eq(emails.id, id));
  }
}

/** Called by the scheduled job for emails that did not go out the first time. */
export async function retryEmails(now = new Date()): Promise<number> {
  const db = await database();
  const rows = await db.select({ id: emails.id }).from(emails).where(and(eq(emails.status, "queued"), lt(emails.createdAt, new Date(now.getTime() - 60_000)))).orderBy(emails.createdAt).limit(50);
  for (const r of rows) await deliver(r.id);
  return rows.length;
}
export const emailConnected = () => Boolean(env().RESEND_API_KEY);
