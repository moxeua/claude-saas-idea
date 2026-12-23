"use server";
import { attempt, type Result } from "@/server/errors";
import { clientIp, limit } from "@/server/limits";
import { askSupport, type SUPPORT_TOPICS } from "@/server/services/support";
import { currentUser } from "@/server/session";

export async function supportAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    await limit(`support:${await clientIp()}`, 5, 3600);
    const user = await currentUser();
    await askSupport({ email: String(d.get("email") ?? ""), topic: String(d.get("topic") ?? "") as (typeof SUPPORT_TOPICS)[number], message: String(d.get("message") ?? "") }, { userId: user?.id, workspaceId: user?.sessionWorkspaceId });
  }) as Promise<Result>;
}
