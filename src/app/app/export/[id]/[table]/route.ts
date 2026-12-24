import { qrSvg } from "@/lib/qr";
import { env } from "@/server/env";
import { csvOf, csvStream, download, fileResponse } from "@/server/download";
import { Problem } from "@/server/errors";
import { limit } from "@/server/limits";
import { getBallot } from "@/server/services/ballots";
import { makeTable, TABLES, voteLines, winnersText, type TableName } from "@/server/services/exports";
import { actorOf, requireContext, requireRole } from "@/server/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; table: string }> }) {
  const { id, table } = await params;
  return download(async () => {
    const actor = actorOf(await requireContext());
    const { ballot, publication } = await getBallot(actor.workspaceId, id);
    if (table === "code") return new Response(qrSvg(`${env().APP_URL}/${publication.slug}/${ballot.slug}`), { headers: { "content-type": "image/svg+xml", "content-disposition": `attachment; filename="${ballot.slug}-code.svg"` } });
    if (table === "print") {
      await requireRole("owner", "editor");
      return fileResponse(`${ballot.title} winners`, await winnersText(actor, ballot), "txt");
    }
    if (table === "votes") {
      await requireRole("owner", "editor");
      await limit(`votes:${actor.workspaceId}`, 20, 3_600);
      return csvStream(`${ballot.title} votes`, voteLines(actor, ballot));
    }
    if (!Object.hasOwn(TABLES, table)) throw new Problem("This list does not exist.", "not_found");
    const t = await makeTable(actor, ballot, table as TableName);
    return fileResponse(t.name, csvOf(t), "csv");
  });
}
