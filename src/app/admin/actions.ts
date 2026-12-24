"use server";
import { attempt, type Result } from "@/server/errors";
import * as admin from "@/server/services/admin";
import { requireAdmin } from "@/server/session";

export async function grantAction(id: string, _: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    await requireAdmin();
    await admin.grantPlan(id, String(d.get("plan")), Number(d.get("days") || 365));
  }) as Promise<Result>;
}
export async function suspendAction(id: string, on: boolean): Promise<Result> {
  return attempt(async () => {
    await requireAdmin();
    await admin.setSuspended(id, on);
  }) as Promise<Result>;
}
export async function closeSupportAction(id: string, closed: boolean): Promise<Result> {
  return attempt(async () => {
    await requireAdmin();
    await admin.closeSupport(id, closed);
  }) as Promise<Result>;
}
export async function takeDownAction(id: string, down: boolean): Promise<Result> {
  return attempt(async () => {
    await requireAdmin();
    await admin.takeDown(id, down === true);
  }) as Promise<Result>;
}
export async function removeEntryAction(ballot: string, nominee: string, _: Result | null, d: FormData): Promise<Result> {
  return attempt(async () => {
    await requireAdmin();
    await admin.removeEntryAsOwner(ballot, nominee, String(d.get("reason") ?? ""));
  }) as Promise<Result>;
}
