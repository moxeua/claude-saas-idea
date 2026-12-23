import { download, fileResponse } from "@/server/download";
import { batchTable } from "@/server/services/batches";
import { actorOf, requireContext } from "@/server/session";

const VERDICTS = ["pass", "check", "fail"] as const;
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return download(async () => {
    const query = new URL(request.url).searchParams;
    const only = VERDICTS.filter((v) => v === query.get("only"));
    return fileResponse(await batchTable(actorOf(await requireContext()), (await params).id, only.length ? only : [...VERDICTS]), query.get("format"));
  });
}
