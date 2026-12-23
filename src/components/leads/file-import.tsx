"use client";
import { useId, useMemo, useRef, useState } from "react";
import { findHeaderRow, guessMapping, toLeads, uniqueHeaders, type Mapping } from "@/engine/columns";
import { FileProblem, MAX_FILE_BYTES, readFile, type Sheet } from "@/engine/files";
import { FIELD_LABELS, FIELDS, type FieldKey, type Lead, type Question } from "@/engine/types";
import { Button, cx, Notice, Spinner } from "../ui";

export interface Table {
  fileName: string;
  headers: string[];
  rows: string[][];
  /** Row number of the first data row in the file, so messages match what the person sees in Excel. */
  firstRow: number;
}

/** Reads a file in the browser. Nothing is sent anywhere here. */
export function FileDrop({ onTable, label, hint, sample, compact }: { onTable: (t: Table) => void; label: string; hint?: string; sample?: { label: string; load: () => { name: string; bytes: Uint8Array } }; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [sheets, setSheets] = useState<{ name: string; sheets: Sheet[] } | null>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");

  function pick(name: string, sheet: Sheet) {
    const at = findHeaderRow(sheet.rows);
    const headers = sheet.rows[at] ?? [];
    const rows = sheet.rows.slice(at + 1);
    if (!rows.length) return setProblem("There are column names but no rows below them.");
    const width = Math.max(headers.length, ...rows.slice(0, 50).map((r) => r.length));
    onTable({ fileName: name, headers: uniqueHeaders(Array.from({ length: width }, (_, i) => headers[i] ?? "")), rows, firstRow: at + 2 });
  }
  async function read(name: string, bytes: () => Promise<Uint8Array> | Uint8Array) {
    setBusy(true);
    setProblem("");
    setSheets(null);
    // Lets the browser show the spinner before a large file keeps it busy.
    await new Promise((r) => setTimeout(r, 30));
    try {
      const found = readFile(name, await bytes()).filter((s) => s.rows.length > 1);
      if (!found.length) setProblem("The file has no rows in it.");
      else if (found.length === 1) pick(name, found[0]!);
      else setSheets({ name, sheets: found });
    } catch (e) {
      setProblem(e instanceof FileProblem ? e.message : "This file could not be read. Save it as CSV or XLSX and try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  function take(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return setProblem("The file is larger than 25 MB. Split it and try again.");
    void read(file.name, async () => new Uint8Array(await file.arrayBuffer()));
  }

  return (
    <div className="grid gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files[0]);
        }}
        className={cx("grid gap-3 border border-dashed px-5 transition-colors", compact ? "py-4" : "py-7", over ? "border-action bg-action-wash" : "border-edge bg-wash")}
      >
        <div>
          <p className="font-semibold">{label}</p>
          <p className="text-sm text-muted">{hint ?? "CSV or Excel, up to 20,000 rows. Any column names."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={input} id={id} type="file" accept=".csv,.tsv,.txt,.xlsx,.xlsm" aria-label={label} className="sr-only" tabIndex={-1} onChange={(e) => take(e.target.files?.[0])} />
          <Button look={compact ? "plain" : "primary"} size={compact ? "sm" : "md"} disabled={busy} onClick={() => input.current?.click()}>
            {busy && <Spinner />}
            {busy ? "Reading" : "Choose a file"}
          </Button>
          <Button look="quiet" size={compact ? "sm" : "md"} onClick={() => setPaste(!paste)} aria-expanded={paste}>
            Paste rows
          </Button>
          {sample && (
            <Button
              look="quiet"
              size={compact ? "sm" : "md"}
              disabled={busy}
              onClick={() => {
                const s = sample.load();
                void read(s.name, () => s.bytes);
              }}
            >
              {sample.label}
            </Button>
          )}
        </div>
        {paste && (
          <div className="grid gap-2">
            <label htmlFor={`${id}-paste`} className="text-sm font-semibold">
              Copy the rows in Excel or Google Sheets, with the column names, and paste them here
            </label>
            <textarea id={`${id}-paste`} className="field min-h-32 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} />
            <Button size="sm" className="w-fit" disabled={!text.trim() || busy} onClick={() => void read("Pasted rows.txt", () => new TextEncoder().encode(text))}>
              Use these rows
            </Button>
          </div>
        )}
        {sheets && (
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-semibold">Which sheet has the rows?</legend>
            <div className="flex flex-wrap gap-2">
              {sheets.sheets.map((s) => (
                <Button key={s.name} look="plain" size="sm" onClick={() => pick(sheets.name, s)}>
                  {s.name} ({(s.rows.length - 1).toLocaleString("en-US")} rows)
                </Button>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      {problem && (
        <Notice kind="problem" live>
          {problem}
        </Notice>
      )}
    </div>
  );
}

const examples = (rows: string[][], i: number) => [...new Set(rows.slice(0, 60).map((r) => r[i]?.trim()).filter((v): v is string => Boolean(v)))].slice(0, 2);

/** Reads a table with the columns as they are recognised. For the samples, where nobody has to confirm them. */
export const recognised = (t: Table, questions: Question[] = []): Lead[] => toLeads(t.headers, t.rows, guessMapping(t.headers, t.rows, questions), t.firstRow);

/** Matches the columns of a file to what the checks understand. Most are recognised by name or content. */
export function ColumnMatch({ table, questions = [], onDone, onBack, action }: { table: Table; questions?: Question[]; onDone: (leads: Lead[], mapping: Mapping) => void; onBack: () => void; action: string }) {
  const [mapping, setMapping] = useState<Mapping>(() => guessMapping(table.headers, table.rows, questions));
  const [all, setAll] = useState(false);
  const unmatched = mapping.filter((m) => !m).length;
  const has = (f: FieldKey) => mapping.includes(f);
  const missing = !has("email") ? "Match the email column. Without it, duplicates and email problems cannot be found." : "";
  const shown = useMemo(() => table.headers.map((h, i) => ({ h, i, values: examples(table.rows, i) })).filter((c) => c.values.length || mapping[c.i]), [table, mapping]);
  const visible = all ? shown : shown.filter((c) => mapping[c.i] || shown.length <= 12);

  function set(i: number, value: string) {
    setMapping((m) => m.map((x, j) => (j === i ? ((value || null) as Mapping[number]) : x === value ? null : x)));
  }
  return (
    <div className="grid gap-5">
      <div>
        <h3 className="text-lg">Check that the columns match</h3>
        <p className="text-sm text-muted">
          {table.fileName}, {table.rows.length.toLocaleString("en-US")} rows. Columns without a match are kept and delivered as they are.
        </p>
      </div>
      <div className="border-t border-line">
        {visible.map(({ h, i, values }) => (
          <div key={i} className="grid items-center gap-x-6 gap-y-1 border-b border-line py-2.5 sm:grid-cols-[minmax(0,1fr)_16rem]">
            <div className="min-w-0">
              <p className="truncate font-semibold" id={`col-${i}`}>
                {h}
              </p>
              <p className="truncate text-sm text-muted">{values.join(", ") || "Empty"}</p>
            </div>
            <select aria-labelledby={`col-${i}`} className="field" value={mapping[i] ?? ""} onChange={(e) => set(i, e.target.value)}>
              <option value="">No match, keep as it is</option>
              {FIELDS.map((f) => (
                <option key={f} value={f}>
                  {FIELD_LABELS[f]}
                </option>
              ))}
              {questions.length > 0 && (
                <optgroup label="Questions in the spec">
                  {questions.map((q) => (
                    <option key={q.id} value={`question:${q.id}`}>
                      {q.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        ))}
      </div>
      {visible.length < shown.length && (
        <Button look="quiet" size="sm" className="w-fit" onClick={() => setAll(true)}>
          Show {unmatched} columns without a match
        </Button>
      )}
      {missing && <Notice kind="warning">{missing}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={Boolean(missing) && !has("full_name") && !has("last_name")} onClick={() => onDone(toLeads(table.headers, table.rows, mapping, table.firstRow), mapping)}>
          {action}
        </Button>
        <Button look="quiet" onClick={onBack}>
          Choose another file
        </Button>
      </div>
    </div>
  );
}
