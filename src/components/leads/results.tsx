"use client";
import { useMemo, useState } from "react";
import { writeCsv, writeXlsx } from "@/engine/files";
import { FIELD_LABELS, FIELDS, RULE_LABELS, type CheckedLead, type CheckResult, type Question, type RuleCode, type Verdict } from "@/engine/types";
import { Button, cx } from "../ui";
import { Docket, VERDICT_LABEL } from "./docket";
import { LeadList } from "./lead-list";

const PAGE = 50;
export const save = (name: string, bytes: BlobPart, type: string) => {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function resultTable(leads: CheckedLead[], questions: Question[]) {
  const fields = FIELDS.filter((f) => leads.some((l) => l.lead.fields[f]));
  const extras = [...new Set(leads.flatMap((l) => Object.keys(l.lead.extra)))];
  return {
    headers: ["Row", "Result", "Problems", "What to look at", ...fields.map((f) => FIELD_LABELS[f]), ...questions.map((q) => q.label), ...extras],
    rows: leads.map((l) => [String(l.row), VERDICT_LABEL[l.verdict], [...new Set(l.findings.map((f) => RULE_LABELS[f.rule]))].join("; "), l.findings.map((f) => f.message).join(" "), ...fields.map((f) => l.lead.fields[f] ?? ""), ...questions.map((q) => l.lead.answers[q.id] ?? ""), ...extras.map((k) => l.lead.extra[k] ?? "")]),
  };
}

/** The result of a check that happened in this browser. */
export function Results({ result, questions = [], fileName }: { result: CheckResult; questions?: Question[]; fileName: string }) {
  const { summary } = result;
  const [open, setOpen] = useState<Verdict>(summary.fail ? "fail" : summary.check ? "check" : "pass");
  const [rule, setRule] = useState<RuleCode | null>(null);
  const [page, setPage] = useState(1);
  const items = useMemo(() => result.leads.filter((l) => l.verdict === open && (!rule || l.findings.some((f) => f.rule === rule))), [result, open, rule]);
  const rules = useMemo(() => {
    const n = new Map<RuleCode, number>();
    for (const l of result.leads) if (l.verdict === open) for (const r of new Set(l.findings.map((f) => f.rule))) n.set(r, (n.get(r) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]);
  }, [result, open]);
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  const base = fileName.replace(/\.[^.]+$/, "");
  const choose = (v: Verdict) => {
    setOpen(v);
    setRule(null);
    setPage(1);
  };
  return (
    <Docket counts={summary} open={open} onOpen={choose} label="Results">
      {rules.length > 0 && <RuleFilter rules={rules} active={rule} onPick={(r) => (setRule(r), setPage(1))} />}
      {items.length ? (
        <LeadList items={items.slice((page - 1) * PAGE, page * PAGE).map((l) => ({ key: String(l.row), ...l }))} questions={questions} />
      ) : (
        <p className="px-5 py-10 text-muted">{open === "pass" ? "No lead meets the whole spec." : open === "check" ? "Nothing here needs a decision." : "No lead breaks the spec."}</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
        {pages > 1 ? (
          <div className="flex items-center gap-3 text-sm">
            <Button look="plain" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span>
              Page {page} of {pages}
            </span>
            <Button look="plain" size="sm" disabled={page === pages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            look="plain"
            size="sm"
            onClick={() => {
              const t = resultTable(result.leads, questions);
              save(`${base} checked.xlsx`, writeXlsx("Checked", t.headers, t.rows) as BlobPart, XLSX_TYPE);
            }}
          >
            Download all as Excel
          </Button>
          <Button
            look="plain"
            size="sm"
            onClick={() => {
              const t = resultTable(items, questions);
              save(`${base} ${VERDICT_LABEL[open].toLowerCase()}.csv`, writeCsv(t.headers, t.rows), "text/csv;charset=utf-8");
            }}
          >
            Download these as CSV
          </Button>
        </div>
      </div>
    </Docket>
  );
}

export function RuleFilter({ rules, active, onPick }: { rules: [RuleCode, number][]; active: RuleCode | null; onPick: (r: RuleCode | null) => void }) {
  return (
    <div role="group" aria-label="Show one problem" className="flex flex-wrap gap-2 border-b border-line px-4 py-3 sm:px-5">
      {rules.map(([r, n]) => (
        <button key={r} type="button" aria-pressed={active === r} onClick={() => onPick(active === r ? null : r)} className={cx("min-h-9 rounded border px-2.5 text-sm", active === r ? "border-ink bg-ink text-white" : "border-edge bg-white hover:border-ink")}>
          {RULE_LABELS[r]} <b className="tabular-nums">{n}</b>
        </button>
      ))}
    </div>
  );
}
