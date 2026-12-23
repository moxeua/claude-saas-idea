import { sql } from "drizzle-orm";
import { database } from "@/server/db/client";
import { report } from "@/server/errors";

export const dynamic = "force-dynamic";

/** For uptime checks. Says only whether the app can reach its database. */
export async function GET() {
  try {
    await (await database()).execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch (e) {
    await report(e, "health");
    return Response.json({ ok: false }, { status: 503 });
  }
}
