"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { reportRows, ReportColumns } from "@/app/(site)/backtest/backtester";
import { importReportAction } from "@/app/app/actions";
import { findReportColumns } from "@/engine/refusals";
import { many } from "@/lib/words";
import type { ImportResult } from "@/server/services/deliveries";
import { useAction } from "../forms";
import { FileDrop, type Table } from "../leads/file-import";
import { Check } from "../leads/pickers";
import { Button, Notice, Spinner } from "../ui";

export function ReportImport({ campaignId, open }: { campaignId: string; open: boolean }) {
  const router = useRouter();
  const [table, setTable] = useState<Table | null>(null);
  const [columns, setColumns] = useState({ reason: -1, status: -1 });
  const [rest, setRest] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const { pending, error, run } = useAction();
  const rows = table ? reportRows(table, columns) : [];
  return (
    <details open={open || result !== null || undefined} className="sheet group">
      <summary className="flex list-none items-center gap-3 px-5 py-4 font-head text-lg font-bold hover:bg-wash sm:px-7">
        <svg viewBox="0 0 12 12" className="size-3 transition-transform group-open:rotate-90" aria-hidden="true">
          <path d="m3.500 1.500 5 4.500-5 4.500" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        Upload the client&apos;s rejection report
      </summary>
      <div className="grid gap-4 px-5 pb-6 sm:px-7">
        <p className="max-w-prose text-muted">For clients who refuse leads in their own system. Each row is matched to a delivered lead by lead ID, email, or name and company.</p>
        {result && (
          <Notice kind={result.unmatched.length ? "warning" : "done"} live title={`${many(result.refused, "lead")} marked as refused${result.accepted ? `, ${result.accepted} as accepted` : ""}`}>
            {result.already > 0 && `${many(result.already, "lead")} ${result.already === 1 ? "was" : "were"} already refused. `}
            {result.unmatched.length > 0 && `${many(result.unmatched.length, "row")} of the report ${result.unmatched.length === 1 ? "was" : "were"} not found among the delivered leads: ${result.unmatched.slice(0, 5).map((u) => `row ${u.row} (${u.who})`).join(", ")}${result.unmatched.length > 5 ? " and more" : ""}.`}
          </Notice>
        )}
        {!table ? (
          <FileDrop
            label="Drop the report here"
            hint="CSV or Excel. It needs the email or lead ID of each refused lead."
            onTable={(t) => {
              setTable(t);
              setResult(null);
              setColumns(findReportColumns(t.headers, t.rows));
            }}
          />
        ) : (
          <>
            <p>
              <b>{table.fileName}</b>, {rows.length.toLocaleString("en-US")} refused {rows.length === 1 ? "row" : "rows"}
            </p>
            <ReportColumns table={table} value={columns} onChange={setColumns} />
            <Check checked={rest} onChange={setRest} hint="Choose this if the report covers the whole delivery.">
              All other leads in these deliveries are accepted
            </Check>
            {error && <Notice kind="problem" live>{error}</Notice>}
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={!rows.length || pending}
                onClick={() =>
                  run(() => importReportAction(campaignId, rows, rest), (r) => {
                    setResult(r.data);
                    setTable(null);
                    router.replace(`/app/campaigns/${campaignId}/refusals`);
                  })
                }
              >
                {pending && <Spinner />}
                Mark {rows.length} as refused
              </Button>
              <Button look="quiet" onClick={() => setTable(null)}>
                Choose another file
              </Button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
