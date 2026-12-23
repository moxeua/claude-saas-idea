import type { Metadata } from "next";
import { Refusals, RefusalTabs } from "@/components/app/refusals";
import { Empty, LinkButton, PageTitle } from "@/components/ui";
import { listRefusals } from "@/server/services/deliveries";
import { actorOf, requireContext } from "@/server/session";
import { refusalFilter, refusalRow } from "@/server/views";

export const metadata: Metadata = { title: "Refusals" };

export default async function RefusalsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const context = await requireContext();
  const all = await listRefusals(actorOf(context));
  const { counts, show, rows } = refusalFilter(all, (await searchParams).show);
  return (
    <>
      <PageTitle lead="From all campaigns. Agree to the ones you will replace, and dispute the ones the spec does not support.">Refusals</PageTitle>
      {all.length > 0 && <RefusalTabs base="/app/refusals" show={show} counts={counts} />}
      {rows.length ? (
        <Refusals key={show} rows={rows.map((r) => refusalRow(r, true))} />
      ) : (
        <Empty title={all.length ? "Nothing here" : "No refusals yet"} action={!all.length && <LinkButton href="/app" look="plain">Go to campaigns</LinkButton>}>
          {all.length ? "No refusal has this answer." : "Refusals appear here when a client decides on a page you sent, or when you upload their report to a campaign."}
        </Empty>
      )}
      {all.length === 1_000 && <p className="text-sm text-muted">Showing the latest 1,000. Open a campaign to see all of its refusals.</p>}
    </>
  );
}
