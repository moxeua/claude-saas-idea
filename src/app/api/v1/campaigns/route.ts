import { withWorkspace } from "@/server/db/client";
import { api } from "@/server/api";
import { campaignLedgers } from "@/server/services/campaigns";

export const GET = (request: Request) =>
  api(request, async (actor) => ({
    campaigns: (await withWorkspace(actor.workspaceId, (tx) => campaignLedgers(tx))).map(({ campaign: c, client }) => ({
      id: c.id,
      name: c.name,
      client: client.name,
      status: c.status,
      starts_on: c.startsOn,
      ends_on: c.endsOn,
      questions: c.spec.questions.map((q) => ({ id: q.id, label: q.label })),
    })),
  }));
