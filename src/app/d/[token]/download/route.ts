import { requireVisit } from "@/server/client-page";
import { download, fileResponse } from "@/server/download";
import { limit } from "@/server/limits";
import { clientFile, noteDownloaded } from "@/server/services/deliveries";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return download(async () => {
    const { view, sender } = await requireVisit((await params).token);
    await limit(`client-download:${view.delivery.id}`, 60, 3600);
    const file = fileResponse(await clientFile(view), new URL(request.url).searchParams.get("format"));
    if (!sender) await noteDownloaded(view);
    return file;
  });
}
