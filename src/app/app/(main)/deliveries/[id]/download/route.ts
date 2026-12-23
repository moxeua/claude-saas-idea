import { download, fileResponse } from "@/server/download";
import { deliveryFile } from "@/server/services/deliveries";
import { actorOf, requireContext } from "@/server/session";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return download(async () => fileResponse(await deliveryFile(actorOf(await requireContext()), (await params).id), new URL(request.url).searchParams.get("format")));
}
