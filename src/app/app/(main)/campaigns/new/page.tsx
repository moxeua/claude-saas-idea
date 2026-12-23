import type { Metadata } from "next";
import { CampaignForm } from "@/components/app/campaign-form";
import { LinkButton, Notice, PageTitle } from "@/components/ui";
import { withWorkspace } from "@/server/db/client";
import { campaigns } from "@/server/db/schema";
import { listClients } from "@/server/services/campaigns";
import { requireContext } from "@/server/session";
import { count, eq } from "drizzle-orm";

export const metadata: Metadata = { title: "New campaign" };

export default async function NewCampaignPage() {
  const { workspace, plan } = await requireContext();
  const clients = await listClients(workspace.id);
  const active = await withWorkspace(workspace.id, async (tx) => (await tx.select({ n: count() }).from(campaigns).where(eq(campaigns.status, "active")))[0]!.n);
  if (plan.plan.campaigns !== null && active >= plan.plan.campaigns)
    return (
      <>
        <PageTitle>New campaign</PageTitle>
        <Notice kind="warning" title={`The ${plan.plan.name} plan covers ${plan.plan.campaigns} active campaigns`} action={<LinkButton href="/app/settings/billing" size="sm">See plans</LinkButton>}>
          You have {active}. Finish one that is done, or choose a bigger plan.
        </Notice>
      </>
    );
  return (
    <>
      <PageTitle lead="One campaign is one order from one client. Only the client and a name are needed to start.">New campaign</PageTitle>
      <CampaignForm clients={clients.map(({ id, name }) => ({ id, name }))} currency={workspace.currency} />
    </>
  );
}
