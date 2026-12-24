"use server";
import { attempt, Problem, type Result } from "@/server/errors";
import { stopTips } from "@/server/services/support";

export async function stopTipsAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    if (!(await stopTips(String(d.get("u")), String(d.get("s"))))) throw new Problem("This link is not complete. Open it from the email again, or turn tips off in your account settings.");
  }) as Promise<Result>;
}
