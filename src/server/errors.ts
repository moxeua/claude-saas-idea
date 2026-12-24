import "server-only";
import { env } from "./env";
import { TooMany } from "./limits";

/** A problem the person can fix. The message is shown to them as written. */
export class Problem extends Error {
  constructor(
    message: string,
    public readonly code: "invalid" | "not_found" | "forbidden" | "limit" | "conflict" = "invalid",
  ) {
    super(message);
  }
}

export interface Failure {
  ok: false;
  error: string;
  code: string;
}
export type Result<T = undefined> = ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T })) | Failure;

const isFrameworkSignal = (e: unknown) => typeof e === "object" && e !== null && "digest" in e && /^NEXT_|^DYNAMIC/.test(String((e as { digest: unknown }).digest));

/** Runs an action and turns errors into something a form can show. */
export async function attempt<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() } as Result<T>;
  } catch (e) {
    if (isFrameworkSignal(e)) throw e;
    return failure(e);
  }
}

export function failure(e: unknown): Failure {
  if (e instanceof Problem) return { ok: false, error: e.message, code: e.code };
  if (e instanceof TooMany) return { ok: false, error: e.message, code: "rate" };
  if (e && typeof e === "object" && "issues" in e && Array.isArray((e as { issues: unknown[] }).issues)) {
    const first = (e as { issues: { message: string }[] }).issues[0];
    return { ok: false, error: first?.message ?? "Check the form and try again.", code: "invalid" };
  }
  void report(e, "action");
  return { ok: false, error: "Something went wrong on our side. Nothing was changed. Try again, or write to support.", code: "server" };
}

/** The database driver says what went wrong in the cause; its message only repeats the query. */
export const causeOf = (e: unknown): string => plain(e instanceof Error ? (e.cause instanceof Error ? e.cause.message : e.message) : String(e));
/** The driver puts the values of a query behind "params:". They can hold addresses and sign-in links, so they never reach a log. */
const plain = (text: string) => text.replace(/\s*params:[\s\S]*$/i, "").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "(address)").slice(0, 400);

export async function report(e: unknown, where: string): Promise<void> {
  const error = e instanceof Error ? e : new Error(String(e));
  console.error(JSON.stringify({ level: "error", where, message: plain(error.message), cause: error.cause ? causeOf(error) : undefined, stack: error.stack?.split("\n").filter((l) => /^\s+at /.test(l)).slice(0, 6) }));
  const { ERROR_WEBHOOK_URL } = env();
  if (!ERROR_WEBHOOK_URL) return;
  await fetch(ERROR_WEBHOOK_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `Fairest error in ${where}: ${causeOf(error).slice(0, 300)}` }), signal: AbortSignal.timeout(3000) }).catch(() => {});
}
