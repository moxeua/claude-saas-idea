import type { Metadata } from "next";
import Link from "next/link";
import { DeleteFile, FileLeads, RecheckFile } from "@/components/app/file-leads";
import { Docket } from "@/components/leads/docket";
import { buttonClass, cx, LinkButton, PageTitle, Tag } from "@/components/ui";
import { RULE_LABELS, type RuleCode, type Verdict } from "@/engine/types";
import { longDate } from "@/lib/dates";
import { readBatch } from "@/server/services/batches";
import { actorOf, requireContext } from "@/server/session";
import { orNotFound } from "../../campaigns/[id]/load";

export const metadata: Metadata = { title: "Checked file" };
type Query = { show?: string; rule?: string; page?: string };

export default async function FilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  const { id } = await params;
  const q = await searchParams;
  const context = await requireContext();
  const actor = actorOf(context);
  const first = await orNotFound(readBatch(actor, id, {}));
  const { batch, campaign, client, ready, held } = first;
  const counts = { pass: batch.passed, check: batch.toCheck, fail: batch.failed };
  const open: Verdict = q.show === "pass" || q.show === "check" || q.show === "fail" ? q.show : counts.check ? "check" : counts.fail ? "fail" : "pass";
  const view = await readBatch(actor, id, { verdict: open, rule: q.rule, page: Number(q.page) || 1 });
  const link = (change: Query) => {
    const p = new URLSearchParams(Object.entries({ show: open, ...change }).filter(([, v]) => v) as [string, string][]);
    return `/app/files/${id}?${p}`;
  };
  const rules = first.rules.map((r) => ({ ...r, here: r.n })).filter((r) => r.n > 0);
  return (
    <>
      <div>
        <p>
          <Link href={`/app/campaigns/${campaign.id}`} className="link">
            {campaign.name}
          </Link>
          <span className="text-muted"> for {client.name}</span>
        </p>
        <PageTitle
          lead={`${batch.rowCount.toLocaleString("en-US")} leads checked on ${longDate(batch.checkedAt ?? batch.createdAt)}`}
          action={
            ready > 0 ? (
              <LinkButton href={`/app/files/${id}/deliver`}>
                Deliver {ready.toLocaleString("en-US")} {ready === 1 ? "lead" : "leads"}
              </LinkButton>
            ) : held < batch.rowCount ? (
              <Tag tone="green">Delivered</Tag>
            ) : null
          }
        >
          {batch.fileName}
        </PageTitle>
      </div>

      <Docket counts={counts} open={open} href={(v) => link({ show: v })} label="Results">
        {open !== "pass" && rules.length > 0 && (
          <nav aria-label="Show one problem" className="flex flex-wrap gap-2 border-b border-line px-4 py-3 sm:px-5">
            {rules
              .filter((r) => (open === "fail" ? r.failed > 0 : r.n - r.failed > 0))
              .map((r) => {
                const on = q.rule === r.rule;
                return (
                  <Link key={r.rule} href={link({ rule: on ? "" : r.rule })} scroll={false} aria-current={on ? "true" : undefined} className={cx("inline-flex min-h-9 items-center gap-1.5 rounded border px-2.5 text-sm", on ? "border-ink bg-ink text-white" : "border-edge bg-white hover:border-ink")}>
                    {RULE_LABELS[r.rule as RuleCode]} <b className="tabular-nums">{open === "fail" ? r.failed : r.n - r.failed}</b>
                  </Link>
                );
              })}
          </nav>
        )}
        <FileLeads
          key={`${open}-${q.rule}-${view.page}`}
          batchId={id}
          verdict={open}
          questions={campaign.spec.questions}
          leads={view.leads.map((l) => ({ id: l.id, rowNo: l.rowNo, status: l.status, data: l.data }))}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm sm:px-5">
          {view.pages > 1 ? (
            <nav aria-label="Pages" className="flex items-center gap-3">
              {view.page > 1 && (
                <Link className={buttonClass({ look: "plain", size: "sm" })} href={link({ rule: q.rule, page: String(view.page - 1) })}>
                  Previous
                </Link>
              )}
              <span>
                Page {view.page} of {view.pages}
              </span>
              {view.page < view.pages && (
                <Link className={buttonClass({ look: "plain", size: "sm" })} href={link({ rule: q.rule, page: String(view.page + 1) })}>
                  Next
                </Link>
              )}
            </nav>
          ) : (
            <span />
          )}
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <a className="link" href={`/app/files/${id}/download`} download>
              Download all with results
            </a>
            <a className="link" href={`/app/files/${id}/download?only=${open}&format=csv`} download>
              Download these as CSV
            </a>
          </p>
        </div>
      </Docket>
      <div className="flex flex-wrap items-center gap-3">
        {held > 0 && <RecheckFile id={id} />}
        {held === batch.rowCount && <DeleteFile id={id} campaignId={campaign.id} />}
      </div>
    </>
  );
}
