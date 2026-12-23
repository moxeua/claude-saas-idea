import { withWorkspace } from "@/server/db/client";
import { api } from "@/server/api";
import { Problem } from "@/server/errors";
import { campaignLedgers } from "@/server/services/campaigns";

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(request, async (actor) => {
    const { id } = await params;
    const [found] = /^[0-9a-f-]{36}$/i.test(id) ? await withWorkspace(actor.workspaceId, (tx) => campaignLedgers(tx, id)) : [];
    if (!found) throw new Problem("Campaign not found.", "not_found");
    const { ledger: l, campaign: c } = found;
    return { campaign: { id: c.id, name: c.name }, booked: l.booked, delivered: l.delivered, accepted: l.accepted, waiting: l.waiting, refused: { total: l.refused, not_answered: l.open, agreed: l.agreed, disputed: l.disputed }, replacements: { owed: l.owed, delivered: l.replaced }, still_to_deliver: l.toDeliver, billable: l.billableCents === null ? null : { amount: l.billableCents / 100, currency: c.currency } };
  });
