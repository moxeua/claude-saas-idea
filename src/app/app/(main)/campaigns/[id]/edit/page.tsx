import type { Metadata } from "next";
import Link from "next/link";
import { CampaignForm } from "@/components/app/campaign-form";
import { DeleteCampaign } from "@/components/app/campaign-actions";
import { ListManager } from "@/components/app/lists";
import { Row } from "@/components/leads/spec-editor";
import { PageTitle, Sheet } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { listsFor } from "@/server/services/campaigns";
import { requireContext } from "@/server/session";
import { loadCampaign } from "../load";

export const metadata: Metadata = { title: "Campaign settings" };

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace, role } = await requireContext();
  const { campaign: c, client } = await loadCampaign(workspace.id, id);
  const lists = await listsFor(workspace.id, { campaignId: c.id, clientId: client.id });
  const rows = (filter: (l: (typeof lists)[number]) => boolean) => lists.filter(filter).map((l) => ({ id: l.id, name: l.name, kind: l.kind, entries: l.entries, updated: longDate(l.updatedAt) }));
  const shared = lists.filter((l) => !l.clientId && !l.campaignId);
  const price = (v: number | null) => (v === null ? "" : (v / 100).toFixed(2).replace(/\.00$/, ""));
  return (
    <>
      <div>
        <Link href={`/app/campaigns/${c.id}`} className="link">
          {c.name}
        </Link>
        <PageTitle>Order, spec and terms</PageTitle>
      </div>
      <CampaignForm
        id={c.id}
        clients={[]}
        currency={c.currency}
        start={{ name: c.name, booked: c.booked || null, price: price(c.priceCents), cost: price(c.costCents), billingBasis: c.billingBasis, startsOn: c.startsOn ?? "", endsOn: c.endsOn ?? "", reviewDays: c.reviewDays, reviewDayKind: c.reviewDayKind, autoAccept: c.autoAccept, spec: c.spec }}
        lists={
          <>
            <Row label="Target accounts" hint="If you add a list, every lead has to work at one of these companies.">
              <ListManager single addLabel="Add target accounts" target={{ kind: "accounts", campaignId: c.id }} lists={rows((l) => l.kind === "accounts")} intro="No list. Leads from any company are accepted." />
            </Row>
            <Row label="Do not send, this campaign">
              <ListManager addLabel="Add a list" target={{ kind: "exclusion", campaignId: c.id }} lists={rows((l) => l.kind === "exclusion" && l.campaignId === c.id)} />
            </Row>
            <Row label={`Do not send, every ${client.name} campaign`}>
              <ListManager addLabel="Add a list" target={{ kind: "exclusion", clientId: client.id }} lists={rows((l) => l.kind === "exclusion" && l.clientId === client.id)} />
            </Row>
            {shared.length > 0 && (
              <p className="text-sm text-muted">
                Also used: {shared.map((l) => l.name).join(", ")}. These apply to all clients. <Link className="link" href="/app/lists">See shared lists</Link>
              </p>
            )}
          </>
        }
      />
      {role !== "member" && (
        <Sheet className="mt-6">
          <h2 className="text-lg">Delete this campaign</h2>
          <p className="mt-1 mb-4 max-w-prose text-muted">Deletes its files, deliveries, refusals and lists. Links you sent to the client stop working. If the work is only done, finish the campaign instead.</p>
          <DeleteCampaign id={c.id} name={c.name} />
        </Sheet>
      )}
    </>
  );
}
