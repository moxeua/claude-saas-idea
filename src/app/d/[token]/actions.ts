"use server";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { rememberPasscode, requireVisit, visit } from "@/server/client-page";
import { attempt, Problem, type Result } from "@/server/errors";
import { clientIp, limit } from "@/server/limits";
import { checkPasscode, noteOpened, submitReview, type reviewSchema } from "@/server/services/deliveries";

export async function passcodeAction(token: string, _: Result | null, d: FormData): Promise<Result> {
  const r = await attempt(async () => {
    const v = await visit(token);
    if (!v) throw new Problem("This link is no longer available. Ask the sender for a new one.", "not_found");
    await limit(`passcode:${v.view.delivery.id}`, 20, 900);
    await limit(`passcode-ip:${await clientIp()}`, 30, 900);
    if (!(await checkPasscode(v.view.delivery, String(d.get("passcode") ?? "")))) throw new Problem("That is not the passcode. Ask the sender if you do not have it.");
    await rememberPasscode(v.view.delivery);
  });
  if (!r.ok) return r;
  redirect(`/d/${token}`);
}

/** Called by the page itself, so that mail scanners that only fetch links do not count as a visit. */
export async function openedAction(token: string): Promise<void> {
  const v = await visit(token);
  if (v && !v.locked && !v.sender) await noteOpened(v.view);
}

export async function reviewAction(token: string, input: z.input<typeof reviewSchema>): Promise<Result<{ accepted: number; refused: number }>> {
  return attempt(async () => {
    const v = await requireVisit(token);
    if (v.sender) throw new Problem("You are signed in as the sender. Only the client can decide on this page.", "forbidden");
    await limit(`review:${v.view.delivery.id}`, 60, 3600);
    return submitReview(v.view, input);
  });
}
