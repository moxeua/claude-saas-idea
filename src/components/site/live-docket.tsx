"use client";
import { useMemo, useState } from "react";
import { checkLeads } from "@/engine/check";
import type { Spec, Verdict } from "@/engine/types";
import { SAMPLE_LEADS, SAMPLE_SPEC } from "@/lib/sample";
import { Docket } from "../leads/docket";
import { LeadList } from "../leads/lead-list";
import { cx } from "../ui";

const RULES: { key: string; label: string; part: Partial<Spec> }[] = [
  { key: "place", label: "US and UK only", part: { countries: SAMPLE_SPEC.countries } },
  { key: "level", label: "Manager or above", part: { seniorities: SAMPLE_SPEC.seniorities } },
  { key: "function", label: "IT and security", part: { functions: SAMPLE_SPEC.functions } },
  { key: "company", label: "2 per company", part: { perCompany: 2 } },
  { key: "email", label: "Business email", part: { businessEmail: true } },
];
const OFF: Spec = { ...SAMPLE_SPEC, countries: [], seniorities: [], functions: [], perCompany: null, businessEmail: false, employeesMin: null };
const NOW = new Date("2026-12-01T00:00:00Z");

/** The real checker on eleven invented leads. Switching a rule moves leads between the copies. */
export function LiveDocket() {
  const [on, setOn] = useState<string[]>(RULES.map((r) => r.key));
  const [open, setOpen] = useState<Verdict>("fail");
  const result = useMemo(() => {
    const spec = RULES.filter((r) => on.includes(r.key)).reduce<Spec>((s, r) => ({ ...s, ...r.part }), OFF);
    return checkLeads(SAMPLE_LEADS, { spec, now: NOW });
  }, [on]);
  const items = result.leads.filter((l) => l.verdict === open);
  return (
    <div>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">The client&apos;s spec. Switch a rule off to see what changes.</legend>
        <div className="flex flex-wrap gap-2">
          {RULES.map((r) => {
            const active = on.includes(r.key);
            return (
              <button key={r.key} type="button" aria-pressed={active} onClick={() => setOn(active ? on.filter((k) => k !== r.key) : [...on, r.key])} className={cx("inline-flex min-h-10 items-center gap-2 rounded border px-3 text-sm font-semibold", active ? "border-ink bg-white" : "border-edge bg-transparent text-muted line-through decoration-1")}>
                <span className={cx("grid size-4 place-items-center border", active ? "border-ink bg-ink text-white" : "border-edge")} aria-hidden="true">
                  {active && (
                    <svg viewBox="0 0 12 12" className="size-3">
                      <path d="m2 6.500 2.700 2.700L10 3.500" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  )}
                </span>
                {r.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="mt-5">
        <Docket counts={result.summary} open={open} onOpen={setOpen} label="Result for the sample leads">
          <div className="max-h-[25rem] min-h-52 overflow-y-auto" tabIndex={0} role="region" aria-label="Sample leads" aria-live="polite">
            {items.length ? <LeadList items={items.map((l) => ({ key: String(l.row), row: l.row, lead: l.lead, findings: l.findings }))} /> : <p className="px-5 py-10 text-muted">No lead here with these rules.</p>}
          </div>
        </Docket>
        <p className="mt-2 text-sm text-muted">This is the real checker, running on eleven invented leads.</p>
      </div>
    </div>
  );
}
