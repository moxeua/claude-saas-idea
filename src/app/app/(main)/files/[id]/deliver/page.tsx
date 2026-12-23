import type { Metadata } from "next";
import Link from "next/link";
import { DeliverForm } from "@/components/app/deliver-form";
import { LinkButton, Notice, PageTitle } from "@/components/ui";
import { longDate, reviewDeadline } from "@/lib/dates";
import { withWorkspace } from "@/server/db/client";
import { readBatch } from "@/server/services/batches";
import { campaignLedgers } from "@/server/services/campaigns";
import { actorOf, requireContext } from "@/server/session";
import { orNotFound } from "../../../campaigns/[id]/load";

export const metadata: Metadata = { title: "Deliver" };

export default async function DeliverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await requireContext();
  const { batch, campaign, client, ready } = await orNotFound(readBatch(actorOf(context), id));
  const { ledger } = (await withWorkspace(context.workspace.id, (tx) => campaignLedgers(tx, campaign.id)))[0]!;
  const waiting = batch.toCheck + batch.failed;
  return (
    <>
      <div>
        <Link className="link" href={`/app/files/${id}`}>
          {batch.fileName}
        </Link>
        <PageTitle lead={`${campaign.name}, ${client.name}`}>
          Deliver {ready.toLocaleString("en-US")} {ready === 1 ? "lead" : "leads"}
        </PageTitle>
      </div>
      {ready === 0 ? (
        <Notice kind="warning" title="Nothing to deliver" action={<LinkButton size="sm" href={`/app/files/${id}`}>Back to the file</LinkButton>}>
          No lead in this file passes and is still waiting.
        </Notice>
      ) : (
        <>
          {waiting > 0 && (
            <Notice>
              {waiting.toLocaleString("en-US")} {waiting === 1 ? "lead that fails or needs a look stays" : "leads that fail or need a look stay"} here. Only leads that pass are delivered.
            </Notice>
          )}
          <DeliverForm
            batchId={id}
            ready={ready}
            toDeliver={ledger.toDeliver}
            booked={campaign.booked}
            owed={ledger.owed}
            contacts={client.contactEmails}
            clientName={client.name}
            due={longDate(reviewDeadline(new Date(), campaign.reviewDays, campaign.reviewDayKind))}
            autoAccept={campaign.autoAccept}
            verified={context.user.emailVerifiedAt !== null}
            replyTo={context.user.email}
          />
        </>
      )}
    </>
  );
}
