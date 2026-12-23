import type { ReactNode } from "react";
import { FIELD_LABELS, type FieldKey, type Finding, type Fix, type Lead, type Question } from "@/engine/types";
import { cx } from "../ui";

export interface LeadItem {
  key: string;
  row: number;
  lead: Lead;
  findings: Finding[];
  allowed?: Finding[];
  allowNote?: string;
  allowedBy?: string;
  fixes?: Fix[];
}

const nameOf = (f: Lead["fields"]) => f.full_name || [f.first_name, f.last_name].filter(Boolean).join(" ") || "No name";
const labelOf = (key: string, questions: Question[]) => FIELD_LABELS[key as FieldKey] ?? questions.find((q) => `question:${q.id}` === key || q.id === key)?.label ?? key;

/** One line per lead on wide screens, a small card on phones. */
export function LeadList({ items, questions = [], aside, select }: { items: LeadItem[]; questions?: Question[]; aside?: (item: LeadItem) => ReactNode; select?: (item: LeadItem) => ReactNode }) {
  return (
    <div className="@container">
    <ol className="divide-y divide-line">
      {items.map((item) => {
        const f = item.lead.fields;
        const bad = new Set(item.findings.map((x) => x.field));
        const mark = (...keys: string[]) => (keys.some((k) => bad.has(k)) ? "font-semibold underline decoration-pink-ink decoration-2 underline-offset-3" : "");
        const place = [f.state, f.country].filter(Boolean).join(", ");
        return (
          <li key={item.key} className="grid gap-x-5 gap-y-2 px-4 py-3.5 text-sm @xl:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] @xl:px-5 @4xl:grid-cols-[2rem_minmax(0,11rem)_minmax(0,12rem)_minmax(0,1fr)_auto]">
            <div className="flex items-center gap-3 @xl:row-span-2 @xl:block @4xl:row-span-1">
              {select?.(item)}
              <span className="text-xs text-muted tabular-nums" title="Row in your file">
                <span className="@xl:sr-only">Row </span>
                {item.row}
              </span>
            </div>
            <div className="min-w-0">
              <p className={cx("font-semibold", mark("first_name", "last_name", "full_name"))}>{nameOf(f)}</p>
              <p className={mark("job_title")}>{f.job_title || "No job title"}</p>
            </div>
            <div className="min-w-0">
              <p className={mark("company", "domain", "industry", "employees")}>{f.company || f.domain || "No company"}</p>
              <p className={cx("text-muted", mark("country", "state"))}>{place || "No country"}</p>
              {f.employees && bad.has("employees") && <p className="text-muted">{f.employees} employees</p>}
            </div>
            <div className="min-w-0 space-y-1.5 @xl:col-span-2 @4xl:col-span-1">
              <p className={cx("font-mono text-xs break-all", mark("email"))}>{f.email || "No email"}</p>
              {item.findings.map((x, i) => (
                <p key={i} className="flex gap-2">
                  <Mark severity={x.severity} />
                  <span>
                    {x.message}
                    {x.suggestion && <span className="text-muted"> {x.suggestion}</span>}
                  </span>
                </p>
              ))}
              {Boolean(item.allowed?.length) && (
                <p className="text-muted">
                  Allowed{item.allowedBy ? ` by ${item.allowedBy}` : ""}
                  {item.allowNote ? `: ${item.allowNote}` : ""}
                </p>
              )}
              {item.fixes && item.fixes.length > 0 && (
                <details className="text-muted">
                  <summary className="w-fit underline decoration-line underline-offset-3 hover:decoration-ink">
                    {item.fixes.length} {item.fixes.length === 1 ? "value" : "values"} tidied
                  </summary>
                  <ul className="mt-1 space-y-0.5">
                    {item.fixes.map((x, i) => (
                      <li key={i}>
                        {labelOf(x.field, questions)}: {x.from ? <s>{x.from}</s> : "empty"} {"→"} {x.to || "empty"}. {x.why}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
            {aside && <div className="flex flex-wrap items-start gap-2 @xl:col-start-2 @xl:col-span-2 @4xl:col-span-1 @4xl:col-start-auto">{aside(item)}</div>}
          </li>
        );
      })}
    </ol>
    </div>
  );
}

function Mark({ severity }: { severity: Finding["severity"] }) {
  return severity === "fail" ? (
    <svg viewBox="0 0 16 16" className="mt-1 size-3.5 shrink-0" role="img" aria-label="Fails">
      <path d="m3 3 10 10M13 3 3 13" stroke="#8a1a36" strokeWidth="2.6" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" className="mt-1 size-3.5 shrink-0" role="img" aria-label="Needs a look">
      <path d="M4.500 5.500a3.500 3.500 0 1 1 5 3.200C8.300 9.300 8 9.800 8 11" fill="none" stroke="#5e4a00" strokeWidth="2.2" />
      <circle cx="8" cy="14" r="1.400" fill="#5e4a00" />
    </svg>
  );
}
