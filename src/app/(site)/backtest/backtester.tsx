"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { backtest, type BacktestResult } from "@/engine/backtest";
import { guessMapping } from "@/engine/columns";
import { findReportColumns, isRefusedRow, matchReport, type ReportRow } from "@/engine/refusals";
import { emptySpec, type CheckedLead, type Lead, type MatchList, type Spec } from "@/engine/types";
import { ColumnMatch, FileDrop, recognised, type Table } from "@/components/leads/file-import";
import { LeadList } from "@/components/leads/lead-list";
import { ListInput } from "@/components/leads/list-input";
import { NumberInput } from "@/components/leads/pickers";
import { cleanSpec, Row, SpecEditor } from "@/components/leads/spec-editor";
import { keepSpec } from "@/components/leads/kept-spec";
import { seen } from "@/components/seen";
import { loadDisposable } from "@/components/site/disposable";
import { Button, cx, LinkButton, Notice, Sheet, Spinner } from "@/components/ui";
import { csvBytes, SAMPLE_HEADERS, SAMPLE_REPORT_HEADERS, SAMPLE_REPORT_ROWS, SAMPLE_ROWS, SAMPLE_SPEC } from "@/lib/sample";

export function reportRows(t: Table, columns: { reason: number; status: number }): ReportRow[] {
  const mapping = guessMapping(t.headers, t.rows);
  const cell = (r: string[], f: string) => {
    const i = mapping.findIndex((m) => m === f);
    return i >= 0 ? (r[i] ?? "") : "";
  };
  return t.rows
    .map((r, i) => ({ row: t.firstRow + i, leadId: cell(r, "lead_id"), email: cell(r, "email"), name: cell(r, "full_name") || [cell(r, "first_name"), cell(r, "last_name")].filter(Boolean).join(" "), company: cell(r, "company"), reason: (columns.reason >= 0 ? r[columns.reason] : "") ?? "", status: (columns.status >= 0 ? r[columns.status] : "") ?? "" }))
    .filter(isRefusedRow);
}

/** Lets the person confirm which columns say what was refused and why. */
export function ReportColumns({ table, value, onChange }: { table: Table; value: { reason: number; status: number }; onChange: (v: { reason: number; status: number }) => void }) {
  const select = (key: "reason" | "status", label: string) => (
    <label className="grid gap-1.5">
      <span className="font-semibold">{label}</span>
      <select className="field" value={value[key]} onChange={(e) => onChange({ ...value, [key]: Number(e.target.value) })}>
        <option value={-1}>Not in this file</option>
        {table.headers.map((h, i) => (
          <option key={i} value={i}>
            {h}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {select("reason", "Column with the reason")}
      {select("status", "Column with accepted or refused")}
    </div>
  );
}

const SAMPLE = "Sample delivery.csv";

export function Backtester() {
  const [table, setTable] = useState<Table | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [report, setReport] = useState<Table | null>(null);
  const [columns, setColumns] = useState({ reason: -1, status: -1 });
  const [spec, setSpec] = useState<Spec>(emptySpec);
  const [version, setVersion] = useState(0);
  const [targets, setTargets] = useState<MatchList | null>(null);
  const [block, setBlock] = useState<MatchList | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState(false);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) top.current?.focus();
  }, [result]);

  const match = useMemo(() => {
    if (!leads || !report) return null;
    const rows = reportRows(report, columns);
    const m = matchReport(rows, leads.map((l) => ({ id: String(l.row), leadId: l.fields.lead_id ?? "", email: l.fields.email ?? "", name: l.fields.full_name ?? [l.fields.first_name, l.fields.last_name].filter(Boolean).join(" "), company: l.fields.company ?? "" })));
    return { refused: new Map(m.matched.map((x) => [Number(x.id), x.row.reason || x.row.status])), unmatched: m.unmatched.length };
  }, [leads, report, columns]);

  async function run() {
    if (!leads || !match) return;
    setBusy(true);
    seen("tool_started", { sample: sample ? 1 : 0 });
    const disposableDomains = await loadDisposable();
    await new Promise((r) => setTimeout(r, 30));
    setResult(backtest({ leads, refused: match.refused, context: { spec: cleanSpec(spec), targetAccounts: targets, exclusions: block ? [block] : [], disposableDomains } }));
    setBusy(false);
    seen("tool_completed", { rows: leads.length, sample: sample ? 1 : 0 });
  }
  function readReport(t: Table) {
    setReport(t);
    setColumns(findReportColumns(t.headers, t.rows));
  }

  if (result)
    return (
      <div ref={top} tabIndex={-1} className="grid gap-8 outline-none">
        <Outcome result={result} price={price} sample={sample} onBack={() => setResult(null)} onKeep={() => keepSpec(cleanSpec(spec))} />
      </div>
    );

  const ready = leads && match && match.refused.size > 0;
  return (
    <div className="grid gap-6">
      <Sheet>
        <h2 className="text-xl">1. The file you delivered</h2>
        <div className="mt-4">
          {!table ? (
            <FileDrop
              label="Drop the delivered leads here"
              onTable={(t) => {
                const isSample = t.fileName === SAMPLE;
                setSample(isSample);
                setTable(t);
                setLeads(isSample ? recognised(t, SAMPLE_SPEC.questions) : null);
              }}
              sample={{
                label: "Use a sample delivery and report",
                load: () => {
                  setSpec(SAMPLE_SPEC);
                  setVersion((v) => v + 1);
                  setPrice(45);
                  readReport({ fileName: "Sample rejection report.csv", headers: SAMPLE_REPORT_HEADERS, rows: SAMPLE_REPORT_ROWS, firstRow: 2 });
                  return { name: SAMPLE, bytes: csvBytes(SAMPLE_HEADERS, SAMPLE_ROWS) };
                },
              }}
            />
          ) : leads ? (
            <p className="flex flex-wrap items-center gap-3">
              <span>
                <b>{table.fileName}</b>, {leads.length.toLocaleString("en-US")} leads
              </span>
              <Button look="quiet" size="sm" onClick={() => (setTable(null), setLeads(null))}>
                Choose another file
              </Button>
            </p>
          ) : (
            <ColumnMatch key={table.fileName + table.rows.length} table={table} action="Use these columns" onDone={(l) => setLeads(l)} onBack={() => setTable(null)} />
          )}
        </div>
        {sample && table && <Notice className="mt-4">The people, companies and refusals in the sample are invented.</Notice>}
      </Sheet>

      <Sheet>
        <h2 className="text-xl">2. The client&apos;s rejection report</h2>
        <div className="mt-4 grid gap-4">
          {!report ? (
            <FileDrop label="Drop the report here" hint="It needs the email or lead ID of each refused lead. A reason column makes the result better. Reports that list every lead with a status work too." onTable={readReport} />
          ) : (
            <>
              <p className="flex flex-wrap items-center gap-3">
                <span>
                  <b>{report.fileName}</b>
                  {match && `, ${match.refused.size} refused ${match.refused.size === 1 ? "lead" : "leads"} found in your delivery`}
                </span>
                <Button look="quiet" size="sm" onClick={() => setReport(null)}>
                  Choose another file
                </Button>
              </p>
              <ReportColumns table={report} value={columns} onChange={setColumns} />
              {match && match.unmatched > 0 && <Notice kind="warning">{match.unmatched} rows of the report are not in the delivery, so they are left out.</Notice>}
              {match && match.refused.size === 0 && <Notice kind="problem">None of the refused leads are in the delivered file. Check that both files belong together.</Notice>}
            </>
          )}
        </div>
      </Sheet>

      <Sheet>
        <h2 className="text-xl">3. The spec the client gave you</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">Fill in what was agreed at the time and leave the rest.</p>
        <SpecEditor
          key={version}
          compact
          value={spec}
          onChange={setSpec}
          lists={
            <>
              <Row label="Target accounts">
                <ListInput label="Target accounts" name="Target accounts" value={targets} onChange={setTargets} placeholder="Company names or websites, one per line" />
              </Row>
              <Row label="Do-not-send list">
                <ListInput label="Do-not-send list" name="Do-not-send list" value={block} onChange={setBlock} placeholder="Companies, websites or email addresses, one per line" />
              </Row>
            </>
          }
        />
        <div className="mt-6">
          <Row label="Price per lead" hint="Optional. Only used to work out what the refusals cost." htmlFor="price">
            <NumberInput key={version} id="price" placeholder="For example 45" value={price} onChange={setPrice} className="max-w-40" />
          </Row>
        </div>
      </Sheet>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" disabled={!ready || busy} onClick={() => void run()}>
          {busy && <Spinner />}
          {busy ? "Comparing" : "Compare with the refusals"}
        </Button>
        {!ready && <p className="text-muted">{!leads ? "Add the delivered file first." : "Add the rejection report first."}</p>}
      </div>
    </div>
  );
}

const TABS = [
  { key: "caught", label: "Would have failed", tone: "bg-pink-wash", text: "These broke the spec in the file as you delivered it." },
  { key: "flagged", label: "Would have been shown to you", tone: "bg-canary-wash", text: "The check would have asked a person to look at these before delivery." },
  { key: "missed", label: "Not visible in the file", tone: "bg-white", text: "Nothing in the file points to a problem. Bounced addresses, people who left and contacts the client already had cannot be seen in a file." },
  { key: "falseAlarms", label: "Failed but accepted", tone: "bg-white", text: "The client took these although they break the spec you entered. Either the spec here is stricter than the real one, or the client did not check." },
] as const;

function Outcome({ result, price, sample, onBack, onKeep }: { result: BacktestResult; price: number | null; sample: boolean; onBack: () => void; onKeep: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("caught");
  const found = result.caught.length + result.flagged.length;
  const list: { lead: CheckedLead; reasonText?: string }[] = tab === "falseAlarms" ? result.falseAlarms.map((lead) => ({ lead })) : result[tab];
  const current = TABS.find((t) => t.key === tab)!;
  const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
  return (
    <>
      <Sheet>
        <p className="text-muted">
          {result.delivered.toLocaleString("en-US")} delivered, {result.refused.toLocaleString("en-US")} refused{sample ? ". Invented sample data." : ""}
        </p>
        <h2 className="mt-1 max-w-2xl text-2xl sm:text-3xl">
          {found} of {result.refused} refused {result.refused === 1 ? "lead" : "leads"} could have been found before delivery
        </h2>
        <p className="mt-3 max-w-prose text-muted">
          {result.caught.length} would have failed and {result.flagged.length} would have been shown to you. {result.missed.length} could not be seen in the file.
          {price ? ` At ${usd(price)} per lead, the refusals are worth ${usd(result.refused * price)}, and ${usd(found * price)} of that was visible in the file.` : ""}
        </p>
        {result.reasons.length > 0 && (
          <div className="mt-6 max-w-2xl">
            <h3 className="font-semibold">By the client&apos;s reason</h3>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="border-b border-ink">
                  <th className="py-2 pr-4 text-left font-semibold">Reason</th>
                  <th className="py-2 pr-4 text-right font-semibold">Refused</th>
                  <th className="py-2 text-right font-semibold">Would have failed</th>
                </tr>
              </thead>
              <tbody>
                {result.reasons.map((r) => (
                  <tr key={r.reason} className="border-b border-line">
                    <td className="py-2 pr-4">{r.label}</td>
                    <td className="py-2 pr-4 text-right">{r.refused}</td>
                    <td className="py-2 text-right">{r.caught}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <LinkButton href="/signup" onClick={onKeep}>
            Save this spec in a free account
          </LinkButton>
          <Button look="plain" onClick={onBack}>
            Change the files or the spec
          </Button>
        </div>
      </Sheet>
      <div>
        <div role="group" aria-label="Which leads to show" className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)} className={cx("min-h-11 border px-3.5 text-left text-sm font-semibold", t.tone, tab === t.key ? "border-ink shadow-sheet" : "border-line hover:border-edge")}>
              {t.label} <span className="tabular-nums">{result[t.key].length}</span>
            </button>
          ))}
        </div>
        <div className={cx("mt-1.5 border border-ink", current.tone)}>
          <p className="border-b border-line px-4 py-3 text-sm sm:px-5">{current.text}</p>
          {list.length ? (
            <LeadList
              items={list.slice(0, 200).map(({ lead }) => ({ key: String(lead.row), ...lead }))}
              aside={(item) => {
                const reason = list.find((l) => l.lead.row === item.row)?.reasonText;
                return reason ? (
                  <p className="text-sm lg:w-44">
                    <span className="text-muted">Client: </span>
                    {reason}
                  </p>
                ) : null;
              }}
            />
          ) : (
            <p className="px-5 py-8 text-muted">None.</p>
          )}
          {list.length > 200 && <p className="border-t border-line px-5 py-3 text-sm text-muted">Showing the first 200 of {list.length}.</p>}
        </div>
      </div>
    </>
  );
}
