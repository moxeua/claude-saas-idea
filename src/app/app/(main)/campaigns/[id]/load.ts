import { notFound } from "next/navigation";
import { Problem } from "@/server/errors";
import { getCampaign } from "@/server/services/campaigns";

/** Turns "not found" from a service into the 404 page. */
export async function orNotFound<T>(run: Promise<T>): Promise<T> {
  try {
    return await run;
  } catch (e) {
    if (e instanceof Problem && e.code === "not_found") notFound();
    throw e;
  }
}
export const loadCampaign = (workspaceId: string, id: string) => orNotFound(getCampaign(workspaceId, id));
