"use server";
import { attempt, Problem, type Result } from "@/server/errors";
import { countUp, phaseNow } from "@/server/services/public";
import { countPage } from "@/server/services/countpage";
import { reportName } from "@/server/services/names";
import { findMark } from "@/server/services/record";
import { claimShop } from "@/server/services/selling";
import { checkReceipt, confirmCode, confirmLink, forgetBrowser, keepKey, readKey, requestCode, voteAgain, voteSchema, type CodeSent, type Receipt } from "@/server/services/voting";
import { pageAt } from "@/server/visit";
import { recordText } from "@/lib/record-text";
import { moment } from "@/lib/dates";
import { z } from "zod";

const text = (d: FormData, key: string) => String(d.get(key) ?? "");
const at = z.tuple([z.string().max(60), z.string().max(60)]);
/** Votes only go to a page that is public. A preview can be looked at, not used. */
async function live(where: [string, string]) {
  const [publication, slug] = at.parse(where);
  const { b, preview } = await pageAt(publication, slug);
  if (preview) throw new Problem("This page is not public yet, so votes are not taken.", "conflict");
  return b;
}
const cast = voteSchema.extend({ email: z.string().max(254), optIn: z.boolean(), shared: z.boolean() });

export async function sendCodeAction(where: [string, string], input: unknown): Promise<Result<CodeSent>> {
  return attempt(async () => {
    const d = cast.parse(input);
    return requestCode(await live(where), d.email, d, { optIn: d.optIn, shared: d.shared });
  }) as Promise<Result<CodeSent>>;
}
export type Shown = Omit<Receipt, "key"> & { remembered: boolean };
async function keep(where: [string, string], receipt: Receipt, embedded: boolean): Promise<Shown> {
  const b = await live(where);
  const { key, ...rest } = receipt;
  if (key) await keepKey(b.ballot.id, phaseNow(b.ballot) === "nominate" ? "nominate" : "vote", key, embedded);
  return { ...rest, remembered: Boolean(key) };
}
export async function confirmCodeAction(where: [string, string], ticket: string, code: string, embedded: boolean): Promise<Result<Shown>> {
  return attempt(async () => keep(where, await confirmCode(await live(where), z.uuid().parse(ticket), String(code).slice(0, 20)), embedded === true)) as Promise<Result<Shown>>;
}
export async function confirmLinkAction(where: [string, string], token: string, optIn: boolean): Promise<Result<Shown>> {
  return attempt(async () => keep(where, await confirmLink(await live(where), String(token).slice(0, 80), { optIn: optIn === true }), false)) as Promise<Result<Shown>>;
}
export async function voteAgainAction(where: [string, string], input: unknown): Promise<Result<Shown>> {
  return attempt(async () => {
    const b = await live(where);
    const phase = phaseNow(b.ballot) === "nominate" ? "nominate" : "vote";
    const key = await readKey(b.ballot.id, phase);
    const { key: _, ...rest } = await voteAgain(b, key ?? "", voteSchema.parse(input));
    return { ...rest, remembered: true };
  }) as Promise<Result<Shown>>;
}
export async function notMeAction(where: [string, string], embedded: boolean): Promise<Result> {
  return attempt(async () => forgetBrowser(await live(where), embedded === true)) as Promise<Result>;
}
export async function startedAction(where: [string, string]): Promise<void> {
  await attempt(async () => { const b = await live(where); await countUp(b.ballot, b.publication.timezone, "picks_started"); });
}

export async function checkReceiptAction(where: [string, string], _: unknown, d: FormData): Promise<Result<"unknown" | "received" | "counted" | "held" | "not_counted">> {
  return attempt(async () => checkReceipt((await pageAt(...at.parse(where))).b, text(d, "receipt").slice(0, 40))) as Promise<Result<"unknown" | "received" | "counted" | "held" | "not_counted">>;
}
/** Does a mark on somebody's old receipt still belong to this record? */
export async function checkMarkAction(where: [string, string], _: unknown, d: FormData): Promise<Result<{ found: boolean; line: number; says: string; when: string }>> {
  return attempt(async () => {
    const { b } = await pageAt(...at.parse(where));
    const typed = text(d, "mark").trim();
    if (!/^[0-9a-f]{12,64}$/i.test(typed)) throw new Problem("A mark has 12 letters and digits. It stands on your receipt.");
    const hit = findMark((await countPage(b)).lines, typed);
    return { found: Boolean(hit), line: hit?.line ?? 0, says: hit ? recordText(hit.action, hit.detail) : "", when: hit ? moment(hit.at, b.publication.timezone) : "" };
  }) as Promise<Result<{ found: boolean; line: number; says: string; when: string }>>;
}
export async function reportAction(where: [string, string], nominee: string, _: unknown, d: FormData): Promise<Result> {
  return attempt(async () => reportName(await live(where), nominee, { kind: text(d, "kind"), message: text(d, "message"), email: text(d, "email") })) as Promise<Result>;
}
export async function claimAction(where: [string, string], nominee: string, _: unknown, d: FormData): Promise<Result> {
  return attempt(async () => claimShop(await live(where), nominee, { contact: text(d, "contact"), email: text(d, "email") })) as Promise<Result>;
}
