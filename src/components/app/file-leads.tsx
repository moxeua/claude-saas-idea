"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { allowLeadsAction, deleteFileAction, editLeadAction, recheckFileAction, undoAllowAction } from "@/app/app/actions";
import { FIELD_LABELS, type FieldKey, type Question, type Verdict } from "@/engine/types";
import type { LeadData } from "@/server/services/batches";
import { ActionButton, ConfirmButton, Dialog, useAction } from "../forms";
import { LeadList } from "../leads/lead-list";
import { Button, Field, Notice, Spinner, Tag } from "../ui";

export interface FileLead {
  id: string;
  rowNo: number;
  status: "held" | "delivered" | "accepted" | "refused";
  data: LeadData | null;
}
const STATUS = { delivered: ["blue", "Delivered"], accepted: ["green", "Accepted"], refused: ["pink", "Refused"] } as const;

export function FileLeads({ leads, batchId, verdict, questions }: { leads: FileLead[]; batchId: string; verdict: Verdict; questions: Question[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [editing, setEditing] = useState<FileLead | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const known = leads.filter((l) => l.data);
  const open = verdict === "pass" ? [] : known.filter((l) => l.status === "held");
  const byKey = new Map(leads.map((l) => [l.id, l]));

  if (!leads.length) return <p className="px-5 py-10 text-muted">{verdict === "pass" ? "No lead meets the whole spec yet." : verdict === "check" ? "Nothing here needs a decision." : "No lead breaks the spec."}</p>;
  if (!known.length) return <p className="px-5 py-10 text-muted">The lead details were removed when the retention period ended. The counts stay.</p>;
  return (
    <>
      {open.length > 0 && (
        <AllowBar
          batchId={batchId}
          chosen={chosen}
          all={open.map((l) => l.id)}
          onChoose={setChosen}
          verdict={verdict}
        />
      )}
      <LeadList
        questions={questions}
        items={known.map((l) => ({ key: l.id, row: l.rowNo, ...l.data! }))}
        select={
          open.length
            ? (item) => {
                const l = byKey.get(item.key)!;
                if (l.status !== "held") return null;
                const name = [item.lead.fields.first_name, item.lead.fields.last_name].filter(Boolean).join(" ") || `row ${item.row}`;
                return <input type="checkbox" aria-label={`Choose ${name}`} className="mb-1 block size-5 accent-action" checked={chosen.includes(item.key)} onChange={(e) => setChosen(e.target.checked ? [...chosen, item.key] : chosen.filter((x) => x !== item.key))} />;
              }
            : undefined
        }
        aside={(item) => {
          const l = byKey.get(item.key)!;
          if (l.status !== "held") return <Tag tone={STATUS[l.status][0]}>{STATUS[l.status][1]}</Tag>;
          return (
            <>
              <Button
                look="plain"
                size="sm"
                onClick={() => {
                  setEditing(l);
                  dialog.current?.showModal();
                }}
              >
                Edit
              </Button>
              {Boolean(item.allowed?.length) && (
                <ActionButton look="quiet" size="sm" action={() => undoAllowAction(l.id)}>
                  Undo
                </ActionButton>
              )}
            </>
          );
        }}
      />
      <Dialog ref={dialog} title="Correct this lead">
        {editing && <EditLead key={editing.id} lead={editing} questions={questions} onClose={() => (dialog.current?.close(), setEditing(null))} />}
      </Dialog>
    </>
  );
}

function AllowBar({ batchId, chosen, all, onChoose, verdict }: { batchId: string; chosen: string[]; all: string[]; onChoose: (ids: string[]) => void; verdict: Verdict }) {
  const [note, setNote] = useState("");
  const { pending, error, run } = useAction();
  const every = chosen.length === all.length;
  return (
    <div className="grid gap-3 border-b border-line px-4 py-3 text-sm sm:px-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex min-h-9 items-center gap-2.5">
          <input type="checkbox" className="size-5 accent-action" checked={every} onChange={() => onChoose(every ? [] : all)} />
          Choose all on this page
        </label>
        {chosen.length === 0 && <span className="text-muted">{verdict === "check" ? "Choose the leads that are fine, or edit them." : "Edit a lead to correct it, or choose leads the client has agreed to take."}</span>}
      </div>
      {chosen.length > 0 && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => allowLeadsAction(batchId, chosen, note), () => onChoose([]));
          }}
        >
          <label className="grid min-w-0 flex-1 basis-64 gap-1">
            <span className="font-semibold">Why are {chosen.length === 1 ? "this lead" : `these ${chosen.length} leads`} fine?</span>
            <input className="field" value={note} maxLength={300} required minLength={3} placeholder="Client agreed by email on Tuesday" onChange={(e) => setNote(e.target.value)} />
          </label>
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}
            Let {chosen.length} through
          </Button>
        </form>
      )}
      {error && <Notice kind="problem" live>{error}</Notice>}
    </div>
  );
}

function EditLead({ lead, questions, onClose }: { lead: FileLead; questions: Question[]; onClose: () => void }) {
  const data = lead.data!;
  const bad = [...new Set(data.findings.map((f) => String(f.field ?? "")).filter(Boolean))];
  const keys = [...new Set([...bad.filter((k) => k in FIELD_LABELS), "first_name", "last_name", "email", "job_title", "company", "country", ...Object.keys(data.lead.fields)])] as FieldKey[];
  const start: Record<string, string> = { ...Object.fromEntries(keys.map((k) => [k, data.lead.fields[k] ?? ""])), ...Object.fromEntries(questions.map((q) => [`question:${q.id}`, data.lead.answers[q.id] ?? ""])) };
  const [values, setValues] = useState(start);
  const { pending, error, run } = useAction();
  const changes = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== start[k]));
  const input = (key: string, label: string) => (
    <Field key={key} id={`edit-${key}`} label={label}>
      <input id={`edit-${key}`} className="field" value={values[key]} aria-invalid={bad.includes(key) || bad.includes(key.replace("question:", "")) || undefined} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
    </Field>
  );
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => editLeadAction(lead.id, changes), onClose);
      }}
    >
      {data.findings.length > 0 && <Notice kind="warning">{data.findings.map((f) => f.message).join(" ")}</Notice>}
      <div className="grid max-h-[50vh] gap-4 overflow-y-auto p-1 sm:grid-cols-2">
        {keys.map((k) => input(k, FIELD_LABELS[k]))}
        {questions.map((q) => input(`question:${q.id}`, q.label))}
      </div>
      {error && <Notice kind="problem" live>{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending || !Object.keys(changes).length}>
          {pending && <Spinner />}
          Save and check again
        </Button>
        <Button look="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function RecheckFile({ id }: { id: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="flex flex-wrap items-center gap-3">
      <ActionButton look="plain" size="sm" busy="Checking" action={() => recheckFileAction(id)} then={() => setDone(true)}>
        Check again
      </ActionButton>
      <span className="text-sm text-muted" role="status">
        {done ? "Checked again with the current spec, lists and deliveries." : "Use this after a change to the spec or a list."}
      </span>
    </span>
  );
}
export function DeleteFile({ id, campaignId }: { id: string; campaignId: string }) {
  const router = useRouter();
  return (
    <ConfirmButton look="quiet" size="sm" title="Delete this file?" text="The leads and their results are deleted. The leads stay counted for this month." confirm="Delete file" action={() => deleteFileAction(id)} then={() => router.push(`/app/campaigns/${campaignId}`)}>
      Delete file
    </ConfirmButton>
  );
}
