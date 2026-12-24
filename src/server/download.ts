import "server-only";
import Papa from "papaparse";
import { Problem, report } from "./errors";
import { TooMany } from "./limits";
import type { Table } from "./services/exports";

/** A cell that starts like a formula would run in a spreadsheet, so it gets an apostrophe in front. */
export const harmless = (v: string | number) => (typeof v === "string" && /^[\s]*[=+\-@\t\r]/.test(v) ? `'${v}` : v);
export const csvOf = (t: Pick<Table, "headers" | "rows">) => `\ufeff${Papa.unparse({ fields: t.headers, data: t.rows.map((r) => r.map(harmless)) }, { newline: "\r\n" })}`;

/** The first part is made before the answer starts, so that a refusal still arrives as a refusal. */
export async function csvStream(name: string, parts: AsyncGenerator<Pick<Table, "headers" | "rows">>): Promise<Response> {
  const text = new TextEncoder();
  const first = await parts.next();
  let waiting: string | null = first.done ? "" : csvOf(first.value);
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (waiting !== null) { controller.enqueue(text.encode(waiting)); waiting = null; return; }
      const part = await parts.next();
      if (part.done) return controller.close();
      if (part.value.rows.length) controller.enqueue(text.encode(`\r\n${Papa.unparse(part.value.rows.map((r) => r.map(harmless)), { newline: "\r\n" })}`));
      else controller.enqueue(new Uint8Array(0));
    },
    async cancel() { await parts.return(undefined); },
  });
  return fileResponse(name, body, "csv");
}

export function fileResponse(name: string, body: string | ReadableStream<Uint8Array>, kind: "csv" | "txt" | "json"): Response {
  const file = `${name.replace(/[\\/:*?"<>|\r\n]+/g, " ").trim().slice(0, 120) || "Fairest"}.${kind}`;
  return new Response(body, {
    headers: {
      "content-type": { csv: "text/csv", txt: "text/plain", json: "application/json" }[kind] + "; charset=utf-8",
      "content-disposition": `attachment; filename="${file.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function download(run: () => Promise<Response>): Promise<Response> {
  const text = (message: string, status: number, headers = {}) => new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8", ...headers } });
  try {
    return await run();
  } catch (e) {
    if (e instanceof Problem) return text(e.message, e.code === "not_found" ? 404 : e.code === "forbidden" ? 403 : 400);
    if (e instanceof TooMany) return text(e.message, 429, { "retry-after": String(e.retrySeconds) });
    if (e && typeof e === "object" && "digest" in e) throw e;
    await report(e, "download");
    return text("The file could not be made. Try again in a minute.", 500);
  }
}
