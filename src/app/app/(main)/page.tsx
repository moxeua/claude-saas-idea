import type { Metadata } from "next";
import Link from "next/link";
import { LedgerBar } from "@/components/leads/ledger-bar";
import { specSummary } from "@/lib/spec-summary";
import { Empty, LinkButton, PageTitle, Tag } from "@/components/ui";
import { daysUntil, expectedByNow, shortDate } from "@/lib/dates";
import { percent } from "@/lib/ledger";
import { money } from "@/lib/plans";
import { withWorkspace } from "@/server/db/client";
import { campaignLedgers } from "@/server/services/campaigns";
import { closeDue } from "@/server/services/deliveries";
import { getUsage } from "@/server/services/usage";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { workspace, plan } = await requireContext();
  await closeDue(workspace.id);
  const all = await withWorkspace(workspace.id, (tx) => campaignLedgers(tx));
  const used = await getUsage(workspace.id);
  const finished = (await searchParams).show === "finished";
  const list = all.filter((c) => (c.campaign.status === "finished") === finished);
  const others = all.length - list.length;

  if (!all.length)
    return (
      <>
        <PageTitle lead="Start with a client you know well. A file you already delivered is the quickest test.">Set up your first campaign</PageTitle>
        <ol className="grid gap-px border border-line bg-line sm:grid-cols-3">
          {[
            ["Enter the client's spec", "Titles, countries, company sizes, limits per company. Fill in what was agreed and leave the rest."],
            ["Check a file", "Any CSV or Excel file. You see which leads pass, fail, or need a look."],
            ["Deliver", "Send the client a link, or download the file and record the delivery."],
          ].map(([title, text], i) => (
            <li key={title} className="bg-sheet p-6">
              <p className="font-head text-3xl font-bold text-action">{i + 1}</p>
              <h2 className="mt-1 text-lg">{title}</h2>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-4">
          <LinkButton href="/app/campaigns/new" size="lg">
            Create a campaign
          </LinkButton>
          <Link href="/check" className="link">
            Try the checker with a sample file first
          </Link>
        </div>
      </>
    );

  return (
    <>
      <PageTitle action={<LinkButton href="/app/campaigns/new">New campaign</LinkButton>} lead={<>{used.toLocaleString("en-US")} of {plan.leads.toLocaleString("en-US")} leads checked this month. <Link className="link" href="/app/settings/billing">{plan.plan.name}{plan.reason === "trial" ? " trial" : " plan"}</Link></>}>
        {finished ? "Finished campaigns" : "Campaigns"}
      </PageTitle>
      {list.length ? (
        <ul className="grid gap-4">
          {list.map(({ campaign: c, client, ledger: l, nextDue }) => {
            const expected = expectedByNow(c.booked, c.startsOn, c.endsOn);
            const placed = l.accepted + l.waiting + l.disputed;
            const behind = c.status === "active" && expected !== null && placed < expected * 0.8;
            const summary = specSummary(c.spec);
            return (
              <li key={c.id} className="sheet relative p-5 hover:border-edge sm:p-6">
                <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
                  <div className="min-w-0">
                    <p className="text-sm text-muted">{client.name}</p>
                    <h2 className="text-lg">
                      <Link href={`/app/campaigns/${c.id}`} className="after:absolute after:inset-0">
                        {c.name}
                      </Link>
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{summary.length ? summary.join("; ") : "No target rules yet"}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {l.open > 0 && <Tag tone="pink">{l.open} {l.open === 1 ? "refusal" : "refusals"} to answer</Tag>}
                      {l.owed > 0 && <Tag tone="canary">{l.owed} to replace</Tag>}
                      {nextDue && l.waiting > 0 && <Tag tone="blue">{daysUntil(nextDue) <= 0 ? "Review ends today" : `Review until ${shortDate(nextDue)}`}</Tag>}
                      {behind && <Tag tone="grey">Behind: {placed} of {expected} expected by now</Tag>}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <LedgerBar ledger={l} slim />
                    <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
                      <Fact label="Accepted" value={`${l.accepted.toLocaleString("en-US")}${c.booked ? ` of ${c.booked.toLocaleString("en-US")}` : ""}`} />
                      <Fact label="With the client" value={l.waiting.toLocaleString("en-US")} />
                      <Fact label="Acceptance" value={l.acceptance === null ? "Not yet" : percent(l.acceptance)} />
                      <Fact label="To bill" value={l.billableCents === null ? "No price set" : money(l.billableCents, c.currency)} />
                    </dl>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title={finished ? "No finished campaigns" : "No active campaigns"} action={!finished && <LinkButton href="/app/campaigns/new">New campaign</LinkButton>}>
          {finished ? "A campaign moves here when you mark it as finished." : "All your campaigns are finished."}
        </Empty>
      )}
      {(others > 0 || finished) && (
        <p>
          <Link href={finished ? "/app" : "/app?show=finished"} className="link">
            {finished ? "Back to active campaigns" : `Show ${others} finished`}
          </Link>
        </p>
      )}
    </>
  );
}
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
