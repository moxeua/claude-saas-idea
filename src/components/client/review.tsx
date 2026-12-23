"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { openedAction, reviewAction } from "@/app/d/[token]/actions";
import { REFUSAL_REASON_KEYS, REFUSAL_REASONS, type RefusalReason } from "@/engine/refusals";
import { useAction } from "../forms";
import { Button, cx, Field, Notice, Spinner, Tag } from "../ui";

export interface ReviewRow {
  id: string;
  name: string;
  title: string;
  company: string;
  place: string;
  email: string;
  more: [string, string][];
  status: "delivered" | "accepted" | "refused";
  reason: string | null;
  note: string;
}
const PAGE = 100;

export function NoteVisit({ token }: { token: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void openedAction(token);
  }, [token]);
  return null;
}

interface Props {
  token: string;
  seller: string;
  rows: ReviewRow[];
  closed: boolean;
  canDecide: boolean;
  due: string;
  autoAccept: boolean;
  reviewed: string | null;
  reviewer: string;
}

/** The client refuses the leads that do not fit and accepts the rest in one go. */
export function ClientReview({ token, seller, rows, closed, canDecide, due, autoAccept, reviewed, reviewer }: Props) {
  const [marks, setMarks] = useState<Record<string, { reason: RefusalReason | ""; note: string }>>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [name, setName] = useState(reviewer);
  const [askName, setAskName] = useState(false);
  const [acceptRest, setAcceptRest] = useState(true);
  const [done, setDone] = useState<{ accepted: number; refused: number } | null>(null);
  const { pending, error, setError, run } = useAction();

  const found = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => `${r.name} ${r.title} ${r.company} ${r.email} ${r.place}`.toLowerCase().includes(q)) : rows;
  }, [rows, search]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const at = Math.min(page, pages - 1);
  const count = (s: ReviewRow["status"]) => rows.filter((r) => r.status === s).length;
  const waiting = count("delivered");
  const marked = Object.keys(marks);
  const restLeft = rows.filter((r) => r.status === "delivered" && !marks[r.id]).length;

  const mark = (id: string, next: { reason: RefusalReason | ""; note: string } | null) => {
    setDone(null);
    setMarks(({ [id]: _, ...rest }) => (next ? { ...rest, [id]: next } : rest));
  };
  const send = () => {
    const open = marked.find((id) => !marks[id]!.reason || (marks[id]!.reason === "other" && marks[id]!.note.trim().length < 3));
    if (open) {
      const row = rows.find((r) => r.id === open)!;
      setSearch("");
      setPage(Math.floor(rows.indexOf(row) / PAGE));
      setTimeout(() => document.getElementById(`reason-${open}`)?.focus(), 50);
      return setError(marks[open]!.reason ? `Add a note for ${row.name}, so the sender knows what is wrong.` : `Choose a reason for ${row.name}.`);
    }
    if (!name.trim()) {
      setAskName(true);
      setTimeout(() => document.getElementById("reviewer")?.focus(), 50);
      return setError(`Enter your name, so ${seller} knows who decided.`);
    }
    const refusals = marked.map((leadId) => ({ leadId, reason: marks[leadId]!.reason as RefusalReason, note: marks[leadId]!.note }));
    run(() => reviewAction(token, { reviewer: name, acceptRest: acceptRest && restLeft > 0, refusals }), (r) => {
      setDone(r.data);
      setMarks({});
    });
  };

  return (
    <>
      {done ? (
        <Notice kind="done" live title="Your decision is saved">
          {done.accepted.toLocaleString("en-US")} accepted, {done.refused.toLocaleString("en-US")} refused. {seller} can see it now. {!closed && `You can still refuse a lead until ${due}.`}
        </Notice>
      ) : closed ? (
        <Notice title={`The review period ended on ${due}`}>{autoAccept ? "Leads that were not refused count as accepted." : `Write to ${seller} if something is still open.`}</Notice>
      ) : reviewed ? (
        <Notice kind="done" title={`Reviewed on ${reviewed}`}>
          {count("accepted").toLocaleString("en-US")} accepted, {count("refused").toLocaleString("en-US")} refused. You can still refuse a lead until {due}.
        </Notice>
      ) : (
        <Notice kind="warning" title={`Please review until ${due}`}>
          Refuse the leads that do not meet your spec, and accept the rest. {autoAccept && "Leads you do not refuse by then count as accepted."}
        </Notice>
      )}

      <section className="sheet" aria-label="Leads">
        {rows.length > 10 && (
          <div className="border-b border-line p-4 sm:px-5">
            <input type="search" aria-label="Search leads" placeholder="Search by name, company or email" className="field max-w-md" value={search} onChange={(e) => (setSearch(e.target.value), setPage(0))} />
          </div>
        )}
        <ul className="divide-y divide-line">
          {found.slice(at * PAGE, (at + 1) * PAGE).map((r) => (
            <Row key={r.id} row={r} mark={marks[r.id]} canDecide={canDecide} onMark={(m) => mark(r.id, m)} />
          ))}
        </ul>
        {found.length === 0 && <p className="p-5 text-muted">No lead matches this search.</p>}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-4 border-t border-line p-4 text-sm sm:px-5">
            <Button size="sm" look="plain" disabled={at === 0} onClick={() => setPage(at - 1)}>
              Previous
            </Button>
            <span>
              {(at * PAGE + 1).toLocaleString("en-US")} to {Math.min(found.length, (at + 1) * PAGE).toLocaleString("en-US")} of {found.length.toLocaleString("en-US")}
            </span>
            <Button size="sm" look="plain" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>
              Next
            </Button>
          </div>
        )}
      </section>

      {canDecide && (waiting > 0 || marked.length > 0) && (
        <form
          noValidate
          className="sheet sticky bottom-0 z-10 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 gap-y-3 border-ink p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div>
            <p className="text-lg font-semibold tabular-nums" aria-live="polite">
              {marked.length ? `${marked.length} to refuse` : "Nothing refused"}
            </p>
            {restLeft > 0 && (
              <label className="mt-1 flex min-h-8 items-center gap-2.5 text-sm">
                <input type="checkbox" className="size-5 accent-action" checked={acceptRest} onChange={(e) => setAcceptRest(e.target.checked)} />
                Accept the other {restLeft.toLocaleString("en-US")}
              </label>
            )}
          </div>
          {/* On phones the name is asked for when it is needed, so the bar does not cover the leads. */}
          <div className={cx("order-last col-span-2 md:order-none md:col-span-1 md:block", !askName && "hidden")}>
            <Field id="reviewer" label="Your name">
              <input id="reviewer" className="field" value={name} required maxLength={80} autoComplete="name" onChange={(e) => (setName(e.target.value), setError(""))} />
            </Field>
          </div>
          <Button type="submit" disabled={pending || (!marked.length && !(acceptRest && restLeft))}>
            {pending && <Spinner />}
            {marked.length ? "Send decision" : `Accept ${restLeft === rows.length ? "all" : restLeft.toLocaleString("en-US")}`}
          </Button>
          {error && (
            <Notice kind="problem" live className="col-span-2 md:col-span-3">
              {error}
            </Notice>
          )}
        </form>
      )}
    </>
  );
}

function Row({ row: r, mark, canDecide, onMark }: { row: ReviewRow; mark?: { reason: RefusalReason | ""; note: string }; canDecide: boolean; onMark: (m: { reason: RefusalReason | ""; note: string } | null) => void }) {
  return (
    <li className={cx("grid gap-x-6 gap-y-3 px-4 py-4 text-sm sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,17rem)]", mark && "bg-pink-wash")}>
      <div className="min-w-0">
        <p className="text-base font-semibold">{r.name}</p>
        <p>{r.title}</p>
        <p className="font-mono text-xs break-all text-muted">{r.email}</p>
      </div>
      <div className="min-w-0">
        <p>{r.company}</p>
        <p className="text-muted">{r.place}</p>
        {r.more.length > 0 && (
          <details className="mt-1">
            <summary className="w-fit text-action underline underline-offset-3">More details</summary>
            <dl className="mt-1.5 grid gap-x-3 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)]">
              {r.more.map(([k, v]) => (
                <div key={k} className="sm:contents">
                  <dt className="text-muted">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
      <div className="min-w-0">
        {mark ? (
          <div className="grid gap-2">
            <select id={`reason-${r.id}`} aria-label={`Reason to refuse ${r.name}`} className="field" value={mark.reason} onChange={(e) => onMark({ ...mark, reason: e.target.value as RefusalReason })}>
              <option value="">Why do you refuse it?</option>
              {REFUSAL_REASON_KEYS.map((k) => (
                <option key={k} value={k}>
                  {REFUSAL_REASONS[k].label}
                </option>
              ))}
            </select>
            <input aria-label={`Note about ${r.name}`} className="field" placeholder={mark.reason === "other" ? "What is wrong?" : "Note (optional)"} maxLength={500} value={mark.note} onChange={(e) => onMark({ ...mark, note: e.target.value })} />
            <Button size="sm" look="quiet" className="w-fit" onClick={() => onMark(null)}>
              Do not refuse
            </Button>
          </div>
        ) : r.status === "refused" ? (
          <>
            <Tag tone="pink">Refused</Tag>
            <p className="mt-1">{REFUSAL_REASONS[r.reason as RefusalReason]?.label}</p>
            {r.note && <p className="text-muted">{r.note}</p>}
          </>
        ) : (
          <div className="flex items-center gap-3 md:justify-end">
            {r.status === "accepted" && <Tag tone="green">Accepted</Tag>}
            {canDecide && (
              <Button size="sm" look="plain" aria-label={`Refuse ${r.name}`} onClick={() => onMark({ reason: "", note: "" })}>
                Refuse
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
