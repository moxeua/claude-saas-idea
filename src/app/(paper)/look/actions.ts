"use server";
import { attempt, type Result } from "@/server/errors";
import { answerLook } from "@/server/services/voting";

export async function answerLookAction(v: string, s: string, yes: boolean): Promise<Result> {
  return attempt(async () => answerLook(String(v), String(s), yes === true)) as Promise<Result>;
}
