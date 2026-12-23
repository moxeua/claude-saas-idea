import { count, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campaign, leadsFrom, person, setWorkspace } from "./helpers";
import { withWorkspace } from "@/server/db/client";
import { batches, leads } from "@/server/db/schema";
import { checkFromApi } from "@/server/services/batches";
import { setCampaignStatus } from "@/server/services/campaigns";
import { getUsage } from "@/server/services/usage";

const send = (n: number, from = 0) => leadsFrom(n, from).map(({ fields, answers, extra }) => ({ fields, answers, extra }));

describe("checking leads through the API", () => {
  it("collects leads under one file name, also when requests arrive together", async () => {
    const { actor } = await person("Ann");
    const id = await campaign(actor);
    const results = await Promise.all([0, 1, 2, 3].map((i) => checkFromApi(actor, id, "Webinar", send(5, i * 5))));
    expect(new Set(results.map((r) => r.batchId)).size).toBe(1);
    const stored = await withWorkspace(actor.workspaceId, (tx) => tx.select({ row: leads.rowNo }).from(leads).where(eq(leads.batchId, results[0]!.batchId)));
    expect(stored.map((s) => s.row).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(await getUsage(actor.workspaceId)).toBe(20);
    const again = await checkFromApi(actor, id, "Webinar", send(1));
    expect(again.leads[0]!.verdict).toBe("fail");
    expect(await getUsage(actor.workspaceId)).toBe(20);
  });
  it("stores nothing when the leads do not fit into the plan", async () => {
    const { actor } = await person("Bo");
    const id = await campaign(actor);
    await setWorkspace(actor.workspaceId, { trialEndsAt: new Date(Date.now() - 1000) });
    await expect(checkFromApi(actor, id, "Too many", send(251))).rejects.toMatchObject({ code: "limit" });
    const [n] = await withWorkspace(actor.workspaceId, (tx) => tx.select({ n: count() }).from(batches));
    expect(n!.n).toBe(0);
    expect(await getUsage(actor.workspaceId)).toBe(0);
  });
  it("refuses a finished campaign and one of another workspace", async () => {
    const { actor } = await person("Cy");
    const other = await person("Di");
    const id = await campaign(actor);
    await expect(checkFromApi(other.actor, id, "x", send(1))).rejects.toMatchObject({ code: "not_found" });
    await setCampaignStatus(actor, id, "finished");
    await expect(checkFromApi(actor, id, "x", send(1))).rejects.toMatchObject({ code: "conflict" });
  });
});
