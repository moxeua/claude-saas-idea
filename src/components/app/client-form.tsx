"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteClientAction, updateClientAction } from "@/app/app/actions";
import { FIELD_LABELS, FIELDS } from "@/engine/types";
import type { LayoutColumn } from "@/lib/layout";
import { ConfirmButton, useAction } from "../forms";
import { Row } from "../leads/spec-editor";
import { Button, Notice, Sheet, Spinner } from "../ui";

export function DeleteClient({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmButton look="danger" title={`Delete ${name}?`} text="All campaigns, files, deliveries and refusals for this client are deleted. This cannot be undone." confirm="Delete client" action={() => deleteClientAction(id)} then={() => router.push("/app/clients")}>
      Delete client
    </ConfirmButton>
  );
}

/** Contacts, and the columns the client wants in the file they receive. */
export function ClientForm(p: { id: string; name: string; contacts: string[]; layout: LayoutColumn[]; questions: { id: string; label: string }[] }) {
  const [name, setName] = useState(p.name);
  const [contacts, setContacts] = useState(p.contacts.join(", "));
  const [layout, setLayout] = useState(p.layout);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const sources = [...FIELDS.map((f) => ({ source: f as string, label: FIELD_LABELS[f] })), ...p.questions.map((q) => ({ source: `question:${q.id}`, label: q.label }))];
  const labelOf = (source: string) => sources.find((s) => s.source === source)?.label ?? source.replace(/^extra:/, "");
  const unused = sources.filter((s) => !layout.some((c) => c.source === s.source));
  const change = (next: LayoutColumn[]) => {
    setLayout(next);
    setSaved(false);
  };
  const move = (i: number, by: number) => {
    const next = [...layout];
    const [c] = next.splice(i, 1);
    next.splice(i + by, 0, c!);
    change(next);
  };
  return (
    <Sheet>
      <form
        className="grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateClientAction(p.id, { name, contactEmails: contacts.split(/[\s,;]+/).filter(Boolean), layout }), () => setSaved(true));
        }}
      >
        <h2 className="text-xl">Contacts and file layout</h2>
        <Row label="Name" htmlFor="client-name">
          <input id="client-name" className="field max-w-md" value={name} maxLength={120} required onChange={(e) => (setName(e.target.value), setSaved(false))} />
        </Row>
        <Row label="Contacts" hint="Deliveries are sent to these addresses. Up to 5, separated by commas." htmlFor="contacts">
          <input id="contacts" className="field" value={contacts} placeholder="name@client.com" onChange={(e) => (setContacts(e.target.value), setSaved(false))} />
        </Row>
        <Row label="Columns" hint="The order and the names the client wants. Without a layout, the file has every column of the leads.">
          <div className="grid gap-3">
            {layout.length > 0 && (
              <ol className="border-t border-line">
                {layout.map((c, i) => (
                  <li key={c.source} className="grid items-center gap-x-3 gap-y-1.5 border-b border-line py-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
                    <span className="text-sm">{labelOf(c.source)}</span>
                    <input aria-label={`Column name for ${labelOf(c.source)}`} className="field" value={c.header} maxLength={120} required onChange={(e) => change(layout.map((x, j) => (j === i ? { ...x, header: e.target.value } : x)))} />
                    <span className="flex">
                      <Icon label={`Move ${labelOf(c.source)} up`} disabled={i === 0} onClick={() => move(i, -1)} d="m3 8 5-5 5 5M8 3v10" />
                      <Icon label={`Move ${labelOf(c.source)} down`} disabled={i === layout.length - 1} onClick={() => move(i, 1)} d="m3 8 5 5 5-5M8 13V3" />
                      <Icon label={`Remove ${labelOf(c.source)}`} onClick={() => change(layout.filter((_, j) => j !== i))} d="m4 4 8 8m0-8-8 8" />
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex flex-wrap gap-3">
              {unused.length > 0 && (
                <select aria-label="Add a column" className="field max-w-64" value="" onChange={(e) => e.target.value && change([...layout, { source: e.target.value, header: labelOf(e.target.value) }])}>
                  <option value="">Add a column</option>
                  {unused.map((s) => (
                    <option key={s.source} value={s.source}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
              {layout.length === 0 && (
                <Button look="quiet" onClick={() => change(["first_name", "last_name", "email", "phone", "job_title", "company", "country"].map((s) => ({ source: s, header: labelOf(s) })))}>
                  Start with the usual columns
                </Button>
              )}
            </div>
          </div>
        </Row>
        {error && <Notice kind="problem" live>{error}</Notice>}
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}
            Save client
          </Button>
          {saved && (
            <p role="status" className="font-semibold text-green-ink">
              Saved
            </p>
          )}
        </div>
      </form>
    </Sheet>
  );
}

function Icon({ label, d, ...rest }: { label: string; d: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} className="grid size-10 place-items-center rounded hover:bg-desk disabled:opacity-30" {...rest}>
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    </button>
  );
}
