import { download, fileResponse } from "@/server/download";
import { exportAccount } from "@/server/services/exports";
import { audit } from "@/server/services/workspaces";
import { actorOf, requireRole } from "@/server/session";

export const GET = () => download(async () => {
  const actor = actorOf(await requireRole("owner"));
  const all = await exportAccount(actor);
  await audit(actor, "Downloaded the whole account");
  return fileResponse("fairest-account", JSON.stringify(all, null, 2), "json");
});
