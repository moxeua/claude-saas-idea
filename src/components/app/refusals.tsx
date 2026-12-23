"use client";
import Link from "next/link";
import { useState } from "react";
import { answerAction } from "@/app/app/actions";
import { REFUSAL_REASONS, STANDING_LABELS, type RefusalReason, type Standing } from "@/engine/refusals";
import type { LeadData } from "@/server/services/batches";
import { useAction } from "../forms";
import { Button, cx, Notice, Spinner, Tag, type Tone } from "../ui";

export interface RefusalRow {
  id: string;
  rowNo: number;
  reason: string | null;
  standing: Standing | null;
  response: "open" | "agreed" | "disputed" | null;
  refused: string;
  data: LeadData | null;
  delivery: number | null;
  campaign?: { id: string; name: string };
  client?: string;
}
const TONE: Record<Standing, Tone> = { supported: "pink", not_supported: "green", cannot_tell: "canary", outside_spec: "green" };
const ANSWER = { agreed: ["grey", "Agreed, replace"], disputed: ["blue", "Disputed"] } as const;
type Answer = "agreed" | "disputed" | "accepted";

/** Every refusal next to what the file and the spec say about it. */
export function Refusals({ rows }: { rows: RefusalRow[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const { pending, error, run } = useAction();
  const open = rows.filter((r) => r.response === "open").map((r) => r.id);
  const answer = (ids: string[], a: Answer) =>
    run(() => answerAction(ids, a, ids.length > 1 || chosen.length ? note : ""), () => {
      setChosen([]);
      setNote("");
    });
  return (
    <div className="sheet">
      {open.length > 1 && (
        <div className="grid gap-3 border-b border-line px-4 py-3 text-sm sm:px-5">
          <label className="flex min-h-9 w-fit items-center gap-2.5">
            <input type="checkbox" className="size-5 accent-action" checked={open.every((id) => chosen.includes(id))} onChange={(e) => setChosen(e.target.checked ? open : [])} />
            Choose all {open.length} without an answer
          </label>
          {chosen.length > 0 && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="grid min-w-0 flex-1 basis-64 gap-1">
                <span className="font-semibold">Note for {chosen.length} refusals (optional)</span>
                <input className="field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              <Button look="plain" disabled={pending} onClick={() => answer(chosen, "agreed")}>
                {pending && <Spinner />}
                Agree and replace
              </Button>
              <Button look="plain" disabled={pending} onClick={() => answer(chosen, "disputed")}>
                Dispute
              </Button>
            </div>
          )}
        </div>
      )}
      {error && <Notice kind="problem" live className="m-4">{error}</Notice>}
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const f = r.data?.lead.fields ?? {};
          const name = f.full_name || [f.first_name, f.last_name].filter(Boolean).join(" ") || (r.data ? "No name" : "Details removed after the retention period");
          return (
            <li key={r.id} className="grid gap-x-6 gap-y-3 px-4 py-4 text-sm sm:px-5 md:grid-cols-[1.5rem_minmax(0,15rem)_minmax(0,1fr)]">
              <div>{r.response === "open" && open.length > 1 && <input type="checkbox" aria-label={`Choose ${name}`} className="size-5 accent-action" checked={chosen.includes(r.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, r.id] : chosen.filter((x) => x !== r.id))} />}</div>
              <div className="min-w-0">
                <p className="text-base font-semibold">{name}</p>
                <p>{f.job_title}</p>
                <p>{[f.company, f.country].filter(Boolean).join(", ")}</p>
                <p className="font-mono text-xs break-all text-muted">{f.email}</p>
                <p className="mt-1 text-muted">
                  {r.campaign && (
                    <>
                      <Link className="link" href={`/app/campaigns/${r.campaign.id}/refusals`}>
                        {r.campaign.name}
                      </Link>
                      {r.client ? `, ${r.client}` : ""}
                      <br />
                    </>
                  )}
                  {r.delivery ? `Delivery ${r.delivery}, refused` : "Refused"} {r.refused}
                </p>
              </div>
              <div className="min-w-0">
                <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[7.500rem_minmax(0,1fr)]">
                  <dt className="text-muted">Client says</dt>
                  <dd>
                    {REFUSAL_REASONS[r.reason as RefusalReason]?.label ?? "No reason"}
                    {r.data?.refusalNote ? `: ${r.data.refusalNote}` : ""}
                  </dd>
                  <dt className="text-muted">Against the spec</dt>
                  <dd>
                    {r.standing && <Tag tone={TONE[r.standing]}>{STANDING_LABELS[r.standing]}</Tag>}
                    {r.data?.standingNote && <p className="mt-1">{r.data.standingNote}</p>}
                  </dd>
                  {r.response !== "open" && r.response && (
                    <>
                      <dt className="text-muted">Your answer</dt>
                      <dd>
                        <Tag tone={ANSWER[r.response][0]}>{ANSWER[r.response][1]}</Tag>
                        {r.data?.responseNote ? <p className="mt-1">{r.data.responseNote}</p> : null}
                      </dd>
                    </>
                  )}
                </dl>
                <Answers row={r} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Answers({ row }: { row: RefusalRow }) {
  const [dispute, setDispute] = useState(false);
  const [note, setNote] = useState("");
  const { pending, error, run } = useAction();
  const send = (a: Answer) => run(() => answerAction([row.id], a, note), () => setDispute(false));
  return (
    <div className="mt-3 grid gap-2">
      {dispute ? (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send("disputed");
          }}
        >
          <label className="grid gap-1">
            <span className="font-semibold">What do you tell the client?</span>
            <textarea className="field" rows={2} maxLength={500} value={note} placeholder={row.data?.standingNote} onChange={(e) => setNote(e.target.value)} />
          </label>
          <p className="text-muted">The note is part of the statement. Passmuster does not send it to the client.</p>
          <div className="flex gap-2">
            <Button size="sm" type="submit" disabled={pending}>
              Save dispute
            </Button>
            <Button size="sm" look="quiet" onClick={() => setDispute(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {row.response !== "agreed" && (
            <Button size="sm" look="plain" disabled={pending} onClick={() => send("agreed")}>
              Agree and replace
            </Button>
          )}
          {row.response !== "disputed" && (
            <Button size="sm" look="plain" disabled={pending} onClick={() => setDispute(true)}>
              Dispute
            </Button>
          )}
          <Button size="sm" look="quiet" disabled={pending} onClick={() => send("accepted")}>
            Client took it back
          </Button>
          {pending && <Spinner />}
        </div>
      )}
      {error && (
        <p role="alert" className="font-semibold text-pink-ink">
          {error}
        </p>
      )}
    </div>
  );
}

export function RefusalTabs({ base, show, counts }: { base: string; show: string; counts: Record<"open" | "disputed" | "agreed", number> }) {
  return (
    <nav aria-label="Filter refusals" className="flex flex-wrap gap-2">
      {(
        [
          ["open", "To answer"],
          ["disputed", "Disputed"],
          ["agreed", "Agreed"],
        ] as const
      ).map(([key, label]) => (
        <Link key={key} href={`${base}?show=${key}`} aria-current={show === key ? "true" : undefined} className={cx("inline-flex min-h-10 items-center gap-2 rounded border px-3.5 text-sm font-semibold", show === key ? "border-ink bg-ink text-white" : "border-edge bg-white hover:border-ink")}>
          {label} <span className="tabular-nums">{counts[key]}</span>
        </Link>
      ))}
    </nav>
  );
}
