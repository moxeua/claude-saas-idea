import "server-only";
import { writeCsv, writeXlsx } from "@/engine/files";
import { Problem, report } from "./errors";
import { TooMany } from "./limits";

/** Sends a table as a file. The name comes from user text, so it is encoded for the header. */
export function fileResponse(table: { name: string; headers: string[]; rows: string[][] }, format: string | null): Response {
  const csv = format === "csv";
  const name = `${table.name.replace(/[\\/:*?"<>|\r\n]+/g, " ").trim().slice(0, 120) || "Passmuster"}.${csv ? "csv" : "xlsx"}`;
  const body = csv ? new TextEncoder().encode(writeCsv(table.headers, table.rows)) : writeXlsx("Leads", table.headers, table.rows);
  return new Response(body as BodyInit, {
    headers: {
      "content-type": csv ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function download(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof Problem) return new Response(e.message, { status: e.code === "not_found" ? 404 : e.code === "forbidden" ? 403 : 400, headers: { "content-type": "text/plain; charset=utf-8" } });
    if (e instanceof TooMany) return new Response(e.message, { status: 429, headers: { "content-type": "text/plain; charset=utf-8", "retry-after": String(e.retrySeconds) } });
    if (e && typeof e === "object" && "digest" in e) throw e;
    await report(e, "download");
    return new Response("The file could not be made. Try again in a minute.", { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
