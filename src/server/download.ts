import "server-only";
import Papa from "papaparse";
import { Problem, report } from "./errors";
import { TooMany } from "./limits";
import type { Table } from "./services/exports";

/** A cell that starts like a formula would run in a spreadsheet, so it gets an apostrophe in front. Some spreadsheets start a new cell at a semicolon too. */
export const harmless = (v: string | number) => (typeof v === "string" ? v.replace(/(^|;)(?=\s*[=+\-@\t\r])/g, "$1'") : v);
export const csvOf = (t: Pick<Table, "headers" | "rows">) => `\ufeff${Papa.unparse({ fields: t.headers, data: t.rows.map((r) => r.map(harmless)) }, { newline: "\r\n" })}`;

export function fileResponse(name: string, body: string, kind: "csv" | "txt" | "json"): Response {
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
