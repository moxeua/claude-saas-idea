"use client";
import { useEffect, useRef, useState } from "react";
import { checkLeads } from "@/engine/check";
import { emptySpec, type CheckResult, type Lead, type MatchList, type Spec } from "@/engine/types";
import { ColumnMatch, FileDrop, recognised, type Table } from "@/components/leads/file-import";
import { ListInput } from "@/components/leads/list-input";
import { Results } from "@/components/leads/results";
import { cleanSpec, Row, SpecEditor } from "@/components/leads/spec-editor";
import { keepSpec } from "@/components/leads/kept-spec";
import { seen } from "@/components/seen";
import { loadDisposable } from "@/components/site/disposable";
import { Button, LinkButton, Notice, Sheet, Spinner } from "@/components/ui";
import { csvBytes, SAMPLE_HEADERS, SAMPLE_ROWS, SAMPLE_SPEC } from "@/lib/sample";

const SAMPLE = "Sample leads.csv";

export function Checker() {
  const [spec, setSpec] = useState<Spec>(emptySpec);
  const [version, setVersion] = useState(0);
  const [table, setTable] = useState<Table | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [targets, setTargets] = useState<MatchList | null>(null);
  const [block, setBlock] = useState<MatchList | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const loadList = () => void loadDisposable();
  useEffect(() => {
    if (result) top.current?.focus();
  }, [result]);

  async function run(rows: Lead[]) {
    setLeads(rows);
    setBusy(true);
    seen("tool_started", { sample: sample ? 1 : 0 });
    const disposableDomains = await loadDisposable();
    await new Promise((r) => setTimeout(r, 30));
    const r = checkLeads(rows, { spec: cleanSpec(spec), targetAccounts: targets, exclusions: block ? [block] : [], disposableDomains });
    setBusy(false);
    setResult(r);
    seen("tool_completed", { rows: rows.length, sample: sample ? 1 : 0 });
  }

  if (result && table)
    return (
      <div ref={top} tabIndex={-1} className="grid gap-6 outline-none">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl">{table.fileName}</h2>
            <p className="text-muted">
              {result.summary.total.toLocaleString("en-US")} leads checked{sample ? ". These people and companies are invented." : ". The file did not leave your browser."}
              {result.summary.fixes > 0 && ` ${result.summary.fixes} values were tidied, such as country names and phone formats.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button look="plain" size="sm" onClick={() => setResult(null)}>
              Change the spec
            </Button>
            <Button look="plain" size="sm" onClick={() => (setResult(null), setTable(null), setLeads(null))}>
              Check another file
            </Button>
          </div>
        </div>
        <Results result={result} questions={cleanSpec(spec).questions} fileName={table.fileName} />
        <Sheet className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-prose">
            <h2 className="text-lg">Keep the spec and the history</h2>
            <p className="mt-1 text-muted">With a free account you save the client&apos;s spec, find people you already delivered, let the client review on one page, and see how many replacements you owe.</p>
          </div>
          <LinkButton href="/signup" onClick={() => keepSpec(cleanSpec(spec))}>
            Create a free account
          </LinkButton>
        </Sheet>
      </div>
    );

  return (
    <div className="grid gap-6" onFocus={loadList}>
      <Sheet>
        <h2 className="text-xl">1. The leads</h2>
        <div className="mt-4">
          {!table ? (
            <FileDrop
              label="Drop a lead file here"
              onTable={(t) => {
                const isSample = t.fileName === SAMPLE;
                setSample(isSample);
                setTable(t);
                setLeads(isSample ? recognised(t, SAMPLE_SPEC.questions) : null);
              }}
              sample={{
                label: "Use a sample file",
                load: () => {
                  setSpec(SAMPLE_SPEC);
                  setVersion((v) => v + 1);
                  return { name: SAMPLE, bytes: csvBytes(SAMPLE_HEADERS, SAMPLE_ROWS) };
                },
              }}
            />
          ) : leads ? (
            <p className="flex flex-wrap items-center gap-3">
              <span>
                <b>{table.fileName}</b>, {leads.length.toLocaleString("en-US")} leads
              </span>
              <Button look="quiet" size="sm" onClick={() => setLeads(null)}>
                Change the columns
              </Button>
              <Button look="quiet" size="sm" onClick={() => (setTable(null), setLeads(null))}>
                Choose another file
              </Button>
            </p>
          ) : (
            <ColumnMatch key={table.fileName + table.rows.length} table={table} questions={spec.questions.filter((q) => q.label.trim())} action="Use these columns" onDone={(l) => setLeads(l)} onBack={() => setTable(null)} />
          )}
        </div>
        {sample && table && (
          <Notice className="mt-4">The people and companies in the sample are invented. A sample spec is filled in below.</Notice>
        )}
      </Sheet>
      <Sheet>
        <h2 className="text-xl">2. The client&apos;s spec</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">Fill in what the client asked for and leave the rest. An empty rule is not checked.</p>
        <SpecEditor
          key={version}
          value={spec}
          onChange={setSpec}
          lists={
            <>
              <Row label="Target accounts" hint="If you add a list, every lead has to work at one of these companies.">
                <ListInput label="Target accounts" name="Target accounts" value={targets} onChange={setTargets} placeholder={"Company names or websites, one per line"} />
              </Row>
              <Row label="Do-not-send list" hint="Customers, competitors and people who opted out.">
                <ListInput label="Do-not-send list" name="Do-not-send list" value={block} onChange={setBlock} placeholder={"Companies, websites or email addresses, one per line"} />
              </Row>
            </>
          }
        />
      </Sheet>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" disabled={!leads || busy} onClick={() => leads && void run(leads)}>
          {busy && <Spinner />}
          {busy ? "Checking" : "Check the leads"}
        </Button>
        {!leads && <p className="text-muted">{table ? "Confirm the columns first." : "Choose a file first."}</p>}
      </div>
    </div>
  );
}
