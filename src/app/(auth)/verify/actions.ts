"use server";
import { attempt, Problem, type Result } from "@/server/errors";
import { caller, limit } from "@/server/limits";
import { verifyEmail } from "@/server/services/accounts";
import { currentUser } from "@/server/session";

export async function verifyAction(_: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    await limit(`verify-use:${await caller()}`, 20, 3600);
    const user = await currentUser();
    if (!(await verifyEmail(String(d.get("token") ?? ""), { userId: user?.id ?? null, password: String(d.get("password") ?? "") }))) throw new Problem("This link has expired or was already used. Sign in and ask for a new one.");
  }) as Promise<Result>;
}
