import { sameText } from "@/server/crypto";
import { env } from "@/server/env";
import { runJobs } from "@/server/services/jobs";

export const maxDuration = 300;

/** Called every ten minutes by the host's scheduler with "Authorization: Bearer CRON_SECRET". */
export async function GET(request: Request) {
  const { CRON_SECRET } = env();
  if (!CRON_SECRET || !sameText(request.headers.get("authorization") ?? "", `Bearer ${CRON_SECRET}`)) return new Response(null, { status: 401 });
  const done = await runJobs();
  return Response.json(done, { status: done.errors ? 500 : 200 });
}
