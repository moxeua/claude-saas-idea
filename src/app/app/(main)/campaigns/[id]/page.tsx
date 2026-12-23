import type { Metadata } from "next";
import Link from "next/link";
import { CampaignStatus } from "@/components/app/campaign-actions";
import { Upload } from "@/components/app/upload";
import { LedgerBar } from "@/components/leads/ledger-bar";
import { LinkButton, PageTitle, Scroll, Sheet, Tag } from "@/components/ui";
import { REFUSAL_REASONS, type RefusalReason } from "@/engine/refusals";
import { RULE_LABELS, type RuleCode } from "@/engine/types";
import { expectedByNow, longDate, shortDate } from "@/lib/dates";
import { percent } from "@/lib/ledger";
import { money } from "@/lib/plans";
import { specSummary } from "@/lib/spec-summary";
import { withWorkspace } from "@/server/db/client";
import { listBatches } from "@/server/services/batches";
import { campaignLedgers, reasonCounts } from "@/server/services/campaigns";
import { closeDue, listDeliveries } from "@/server/services/deliveries";
import { requireContext } from "@/server/session";
import { loadCampaign } from "./load";

export const metadata: Metadata = { title: "Campaign" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace } = await requireContext();
  const { campaign: c, client } = await loadCampaign(workspace.id, id);
  await closeDue(workspace.id);
  const [{ ledger: l }, reasons] = await withWorkspace(workspace.id, async (tx) => [(await campaignLedgers(tx, id))[0]!, await reasonCounts(tx, id)] as const);
  const files = await listBatches(workspace.id, id);
  const sent = await listDeliveries(workspace.id, id);
  const summary = specSummary(c.spec);
  const expected = expectedByNow(c.booked, c.startsOn, c.endsOn);
  const facts: [string, React.ReactNode, string?][] = [
    ["To bill now", l.billableCents === null ? <Link key="p" className="link text-base font-normal" href={`/app/campaigns/${id}/edit`}>Set a price</Link> : money(l.billableCents, c.currency), c.billingBasis === "accepted" ? `${l.accepted.toLocaleString("en-US")} accepted` : "delivered, without replacements"],
    ["Not decided yet", l.undecidedCents === null ? String(l.waiting + l.open + l.disputed) : money(l.undecidedCents, c.currency), `${l.waiting} with the client, ${l.open + l.disputed} refused and not agreed`],
    ["Replacements owed", String(l.owed), l.owed && l.replacementCostCents ? `about ${money(l.replacementCostCents, c.currency)} to replace` : `${l.replaced} sent so far`],
    ["Acceptance", l.acceptance === null ? "Not yet" : percent(l.acceptance), l.acceptance === null ? "no lead is decided" : `of ${(l.accepted + l.refused).toLocaleString("en-US")} decided leads`],
  ];
  return (
    <>
      <div>
        <Link href={`/app/clients/${client.id}`} className="link">
          {client.name}
        </Link>
        <PageTitle
          action={
            <>
              <LinkButton look="plain" href={`/app/campaigns/${id}/edit`}>
                Order, spec and terms
              </LinkButton>
              <CampaignStatus id={id} status={c.status} />
            </>
          }
        >
          {c.name} {c.status === "finished" && <Tag className="align-middle">Finished</Tag>}
        </PageTitle>
        <p className="mt-2 max-w-3xl text-muted">{summary.length ? summary.join("; ") : <>The spec has no target rules yet. <Link href={`/app/campaigns/${id}/edit`} className="link">Fill it in</Link></>}</p>
      </div>

      {l.delivered > 0 && (
        <Sheet aria-label="Where the campaign stands">
          <LedgerBar ledger={l} />
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 lg:grid-cols-4">
            {facts.map(([label, value, note]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-head text-xl font-bold tabular-nums sm:text-2xl">{value}</dd>
                <dd className="text-sm text-muted">{note}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            {l.open > 0 && <LinkButton href={`/app/campaigns/${id}/refusals`}>Answer {l.open} {l.open === 1 ? "refusal" : "refusals"}</LinkButton>}
            {l.refused > 0 && l.open === 0 && <LinkButton look="plain" href={`/app/campaigns/${id}/refusals`}>See refusals</LinkButton>}
            <LinkButton look="plain" href={`/app/campaigns/${id}/refusals?import=1`}>
              Upload a rejection report
            </LinkButton>
            <a className="link px-2" href={`/app/campaigns/${id}/statement`} download>
              Download statement
            </a>
            {expected !== null && c.status === "active" && (
              <p className="text-sm text-muted">
                {(l.accepted + l.waiting + l.disputed).toLocaleString("en-US")} of {expected.toLocaleString("en-US")} leads expected by today
              </p>
            )}
          </div>
        </Sheet>
      )}

      {c.status === "active" && (
        <Sheet>
          <h2 className="text-xl">Check a file</h2>
          <div className="mt-4">
            <Upload campaignId={id} questions={c.spec.questions} sample={files.length === 0} />
          </div>
        </Sheet>
      )}

      {files.length > 0 && (
        <Sheet>
          <h2 className="text-xl">Files</h2>
          <Scroll label="Files" className="mt-3">
            <table className="w-full min-w-xl text-sm">
              <thead>
                <tr className="border-b border-ink">
                  {["File", "Checked", "Passes", "Needs a look", "Fails"].map((h, i) => (
                    <th key={h} className={`cell font-semibold ${i === 0 ? "pl-0" : i > 1 ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id} className="border-b border-line">
                    <td className="cell pl-0">
                      <Link className="link font-semibold" href={`/app/files/${f.id}`}>
                        {f.fileName}
                      </Link>
                      {f.source === "api" && <span className="text-muted"> by API</span>}
                    </td>
                    <td className="cell">{shortDate(f.createdAt)}</td>
                    <td className="cell text-right">{f.passed.toLocaleString("en-US")}</td>
                    <td className="cell text-right">{f.toCheck.toLocaleString("en-US")}</td>
                    <td className="cell text-right">{f.failed.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </Sheet>
      )}

      {sent.length > 0 && (
        <Sheet>
          <h2 className="text-xl">Deliveries</h2>
          <Scroll label="Deliveries" className="mt-3">
            <table className="w-full min-w-2xl text-sm">
              <thead>
                <tr className="border-b border-ink">
                  {["Delivery", "Leads", "Accepted", "Refused", "Waiting", "Review"].map((h, i) => (
                    <th key={h} className={`cell font-semibold ${i === 0 ? "pl-0" : i < 5 ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sent.map((d) => (
                  <tr key={d.id} className="border-b border-line">
                    <td className="cell pl-0">
                      <Link className="link font-semibold" href={`/app/deliveries/${d.id}`}>
                        Delivery {d.number}
                      </Link>
                      <span className="text-muted">, {shortDate(d.deliveredAt)}</span>
                    </td>
                    <td className="cell text-right">{d.leadCount.toLocaleString("en-US")}</td>
                    <td className="cell text-right">{d.accepted.toLocaleString("en-US")}</td>
                    <td className="cell text-right">{d.refused.toLocaleString("en-US")}</td>
                    <td className="cell text-right">{d.waiting.toLocaleString("en-US")}</td>
                    <td className="cell">{d.reviewedAt ? "Reviewed" : d.closedAt ? `Ended ${shortDate(d.reviewDueAt)}` : d.openedAt ? `Opened, until ${shortDate(d.reviewDueAt)}` : `Until ${longDate(d.reviewDueAt)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </Sheet>
      )}

      {(reasons.refused.length > 0 || reasons.failed.length > 0) && (
        <div className="grid gap-7 lg:grid-cols-2">
          {reasons.refused.length > 0 && (
            <Sheet>
              <h2 className="text-lg">Why the client refuses</h2>
              <Counts rows={reasons.refused.map((r) => ({ label: REFUSAL_REASONS[r.reason as RefusalReason]?.label ?? "Other", n: r.n }))} />
            </Sheet>
          )}
          {reasons.failed.length > 0 && (
            <Sheet>
              <h2 className="text-lg">What stops leads before delivery</h2>
              <Counts rows={reasons.failed.map((r) => ({ label: RULE_LABELS[r.rule as RuleCode] ?? r.rule, n: r.n }))} />
            </Sheet>
          )}
        </div>
      )}
    </>
  );
}

function Counts({ rows }: { rows: { label: string; n: number }[] }) {
  const max = Math.max(...rows.map((r) => r.n));
  return (
    <ul className="mt-3 text-sm">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-x-4 border-b border-line py-2">
          <span>{r.label}</span>
          <b className="text-right tabular-nums">{r.n.toLocaleString("en-US")}</b>
          <span className="mt-1 h-1.5 bg-action" style={{ width: `${Math.max(2, (r.n / max) * 100)}%` }} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
