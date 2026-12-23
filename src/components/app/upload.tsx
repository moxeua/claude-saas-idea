"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addRowsAction, runFileAction, startFileAction } from "@/app/app/actions";
import type { Lead, Question } from "@/engine/types";
import { csvBytes, SAMPLE_HEADERS, SAMPLE_ROWS } from "@/lib/sample";
import { ColumnMatch, FileDrop, type Table } from "../leads/file-import";
import { LinkButton, Notice, Spinner } from "../ui";

/** Parts stay under 1.5 MB, because hosts limit the size of one request. */
export function split(leads: Lead[]): Lead[][] {
  const parts: Lead[][] = [];
  let part: Lead[] = [];
  let size = 0;
  for (const l of leads) {
    const n = JSON.stringify(l).length;
    if (part.length && (part.length >= 1_000 || size + n > 1_500_000)) {
      parts.push(part);
      part = [];
      size = 0;
    }
    part.push(l);
    size += n;
  }
  if (part.length) parts.push(part);
  return parts;
}

export function Upload({ campaignId, questions, sample }: { campaignId: string; questions: Question[]; sample: boolean }) {
  const router = useRouter();
  const [table, setTable] = useState<Table | null>(null);
  const [state, setState] = useState<{ step: "idle" } | { step: "sending"; done: number; of: number } | { step: "checking" } | { step: "error"; error: string; code: string }>({ step: "idle" });

  async function send(leads: Lead[]) {
    const parts = split(leads);
    setState({ step: "sending", done: 0, of: parts.length });
    try {
      const file = await startFileAction(campaignId, table!.fileName);
      if (!file.ok) return setState({ step: "error", ...file });
      for (const [i, part] of parts.entries()) {
        const r = await addRowsAction(file.data, i, part);
        if (!r.ok) return setState({ step: "error", ...r });
        setState({ step: "sending", done: i + 1, of: parts.length });
      }
      setState({ step: "checking" });
      const r = await runFileAction(file.data);
      if (!r.ok) return setState({ step: "error", ...r });
      router.push(`/app/files/${r.data}`);
    } catch {
      setState({ step: "error", error: "The connection was lost. Nothing was saved. Try again.", code: "network" });
    }
  }

  if (state.step === "sending" || state.step === "checking")
    return (
      <div role="status" className="flex items-center gap-3 border border-line bg-wash px-5 py-8">
        <Spinner />
        <p>{state.step === "checking" ? "Checking the leads" : state.of > 1 ? `Uploading, part ${Math.min(state.done + 1, state.of)} of ${state.of}` : "Uploading"}</p>
      </div>
    );
  return (
    <div className="grid gap-4">
      {state.step === "error" && (
        <Notice kind="problem" live action={state.code === "limit" && <LinkButton href="/app/settings/billing" size="sm">See plans</LinkButton>}>
          {state.error}
        </Notice>
      )}
      {table ? (
        <ColumnMatch key={table.fileName + table.rows.length} table={table} questions={questions} action={`Check ${table.rows.length.toLocaleString("en-US")} leads`} onDone={(l) => void send(l)} onBack={() => setTable(null)} />
      ) : (
        <FileDrop
          label="Drop a lead file here"
          onTable={(t) => {
            setTable(t);
            setState({ step: "idle" });
          }}
          sample={sample ? { label: "Use a sample with invented leads", load: () => ({ name: "Sample leads.csv", bytes: csvBytes(SAMPLE_HEADERS, SAMPLE_ROWS) }) } : undefined}
        />
      )}
    </div>
  );
}
