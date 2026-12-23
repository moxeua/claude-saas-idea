import type { Metadata } from "next";
import Link from "next/link";
import { ReportImport } from "@/components/app/report-import";
import { Refusals, RefusalTabs } from "@/components/app/refusals";
import { Empty, PageTitle } from "@/components/ui";
import { listRefusals } from "@/server/services/deliveries";
import { actorOf, requireContext } from "@/server/session";
import { refusalFilter, refusalRow } from "@/server/views";
import { loadCampaign } from "../load";

export const metadata: Metadata = { title: "Refusals" };

export default async function CampaignRefusalsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ show?: string; import?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const context = await requireContext();
  const { campaign, client } = await loadCampaign(context.workspace.id, id);
  const all = await listRefusals(actorOf(context), id);
  const { counts, show, rows } = refusalFilter(all, q.show);
  return (
    <>
      <div>
        <p>
          <Link href={`/app/campaigns/${id}`} className="link">
            {campaign.name}
          </Link>
          <span className="text-muted"> for {client.name}</span>
        </p>
        <PageTitle lead="Each reason is compared with the spec and the file as it was delivered.">Refusals</PageTitle>
      </div>
      <ReportImport campaignId={id} open={q.import === "1"} />
      {all.length > 0 && <RefusalTabs base={`/app/campaigns/${id}/refusals`} show={show} counts={counts} />}
      {rows.length ? <Refusals key={show} rows={rows.map((r) => refusalRow(r, false))} /> : <Empty title={all.length ? "Nothing here" : "No refusals in this campaign"}>{all.length ? "No refusal has this answer." : "Refusals appear here when the client decides on a page you sent, or when you upload their report."}</Empty>}
    </>
  );
}
