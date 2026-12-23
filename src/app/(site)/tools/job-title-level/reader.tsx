"use client";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { seen } from "@/components/seen";
import { Button, Scroll, Tag } from "@/components/ui";
import { readTitle } from "@/engine/title";
import { FUNCTION_LABELS, SENIORITY_LABELS } from "@/engine/types";

const SAMPLE = `VP, Information Security
Head of IT Infrastructure
Product Owner
Network Lead
Executive Assistant to the CEO
Sr. Mgr Demand Generation
CISO
Partner`;
const MAX = 5_000;

export function TitleReader() {
  const [text, setText] = useState(SAMPLE);
  const [copied, setCopied] = useState(false);
  const used = useRef(false);
  const later = useDeferredValue(text);
  const titles = useMemo(() => later.split(/\r?\n/).map((t) => t.split("\t")[0]!.trim()).filter(Boolean), [later]);
  const rows = useMemo(
    () =>
      titles.slice(0, MAX).map((title) => {
        const r = readTitle(title);
        return { title, level: r.seniority ? SENIORITY_LABELS[r.seniority] : "", department: r.functions.map((f) => FUNCTION_LABELS[f]).join(", "), doubt: r.doubt };
      }),
    [titles],
  );
  const copy = () =>
    void navigator.clipboard.writeText([["Job title", "Level", "Department", "Unclear"], ...rows.map((r) => [r.title, r.level, r.department, r.doubt ?? ""])].map((r) => r.join("\t")).join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="grid gap-1.5">
        <label htmlFor="titles" className="font-semibold">
          Job titles, one per line
        </label>
        <textarea
          id="titles"
          rows={8}
          className="field"
          value={text}
          spellCheck={false}
          onFocus={(e) => text === SAMPLE && e.target.select()}
          onChange={(e) => {
            setText(e.target.value);
            if (!used.current) {
              used.current = true;
              seen("tool_completed", {});
            }
          }}
        />
      </div>
      {rows.length > 0 && (
        <div className="sheet">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p role="status">
              {rows.length.toLocaleString("en-US")} {rows.length === 1 ? "title" : "titles"}, {rows.filter((r) => r.doubt || !r.level).length} unclear
            </p>
            <Button size="sm" look="plain" onClick={copy}>
              <span aria-live="polite">{copied ? "Copied" : "Copy for a spreadsheet"}</span>
            </Button>
          </div>
          <Scroll label="Titles with level and department">
            <table className="w-full min-w-xl text-sm">
              <thead>
                <tr className="border-b border-ink">
                  {["Job title", "Level", "Department"].map((h) => (
                    <th key={h} className="cell">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 200).map((r, i) => (
                  <tr key={i} className={r.doubt || !r.level ? "border-b border-line bg-canary-wash" : "border-b border-line"}>
                    <td className="cell">{r.title}</td>
                    <td className="cell">
                      {r.level || "Not clear"}
                      {r.doubt && (
                        <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
                          <Tag tone="canary">Unclear</Tag> <span className="text-muted">{r.doubt}</span>
                        </span>
                      )}
                    </td>
                    <td className="cell">{r.department || <span className="text-muted">Not in the title</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
          {rows.length > 200 && <p className="px-4 py-3 text-sm text-muted">Showing the first 200. The copy has all {rows.length.toLocaleString("en-US")}.</p>}
        </div>
      )}
      {titles.length > MAX && <p className="text-sm text-muted">Only the first {MAX.toLocaleString("en-US")} titles are read.</p>}
    </div>
  );
}
