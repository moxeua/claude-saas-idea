"use server";
import { attempt, type Result } from "@/server/errors";
import { caller, limit } from "@/server/limits";
import { deleteReady, takeReady } from "@/server/services/ready";

const slowly = async () => limit(`ready:${await caller()}`, 30, 3_600);
export async function takeReadyAction(token: string): Promise<Result<Awaited<ReturnType<typeof takeReady>>>> {
  return attempt(async () => { await slowly(); return takeReady(token); });
}
export async function deleteReadyAction(token: string): Promise<Result> {
  return attempt(async () => { await slowly(); await deleteReady(token); }) as Promise<Result>;
}
