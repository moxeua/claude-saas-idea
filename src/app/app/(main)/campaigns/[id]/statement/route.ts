import { download, fileResponse } from "@/server/download";
import { statement } from "@/server/services/deliveries";
import { actorOf, requireContext } from "@/server/session";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return download(async () => fileResponse(await statement(actorOf(await requireContext()), (await params).id), new URL(request.url).searchParams.get("format")));
}
