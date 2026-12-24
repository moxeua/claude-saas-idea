"use server";
import { attempt, Problem, type Result } from "@/server/errors";
import { clientIp, limit } from "@/server/limits";
import { verifyEmail } from "@/server/services/accounts";

export async function verifyAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    await limit(`verify-use:${await clientIp()}`, 30, 3600);
    if (!(await verifyEmail(String(d.get("token") ?? "")))) throw new Problem("This link has expired or was already used. Sign in and ask for a new one.");
  }) as Promise<Result>;
}
