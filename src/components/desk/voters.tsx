"use client";
import { useState } from "react";
import { decideAction, decideHeldAction } from "@/app/app/desk-actions";
import { ASIDE_REASONS, KEEP_REASONS, REASON_TEXT } from "@/lib/ballot";
import { many } from "@/lib/words";
import { useAction } from "../forms";
import { Button, cx, Notice, Spinner, Tag } from "../ui";

export interface VoterLine { id: string; who: string; at: string; status: "counted" | "check" | "aside"; decision: "keep" | "aside" | null; decidedReason: string | null; reasons: string[]; place: string; sameDevice: number; sameNetwork: number; invented: string | null }
const STATUS = { counted: ["blue", "Counted"], check: ["gold", "Held"], aside: ["red", "Set aside"] } as const;
const why = (k: string) => ({ ...KEEP_REASONS, ...ASIDE_REASONS } as Record<string, string>)[k] ?? k;

/** Staff judge how somebody voted, never for whom. The choices are not on this page, or on any other. */
export function Voters({ id, rows, open, held, truth }: { id: string; rows: VoterLine[]; open: boolean; /** How many wait for a decision. */ held: number; truth?: Record<string, string> }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [keep, setKeep] = useState("");
  const [aside, setAside] = useState("");
  const { pending, error, run } = useAction();
  const every = rows.length > 0 && chosen.length === rows.length;
  const act = (decision: "keep" | "aside" | "undo", reason: string) => run(() => decideAction(id, chosen, decision, reason), () => setChosen([]));
  return (
    <div>
      {open && rows.length > 0 && (
        <div className="sticky top-0 z-10 grid gap-3 border-y border-line bg-paper py-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <label className="flex min-h-9 items-center gap-2.5 font-semibold"><input type="checkbox" className="size-5" checked={every} onChange={() => setChosen(every ? [] : rows.map((r) => r.id))} />{chosen.length ? many(chosen.length, "voter") : "All on this page"}</label>
            <span className="flex flex-wrap items-center gap-2">
              <select className="field min-h-9 w-auto max-w-full py-1 text-sm" aria-label="Reason to count them" value={keep} onChange={(e) => setKeep(e.target.value)}><option value="">Count them because</option>{Object.entries(KEEP_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <Button size="sm" disabled={pending || !chosen.length || !keep} onClick={() => act("keep", keep)}>Count</Button>
            </span>
            <span className="flex flex-wrap items-center gap-2">
              <select className="field min-h-9 w-auto max-w-full py-1 text-sm" aria-label="Reason to set them aside" value={aside} onChange={(e) => setAside(e.target.value)}><option value="">Set aside because</option>{Object.entries(ASIDE_REASONS).filter(([k]) => k !== "no_answer").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <Button size="sm" look="plain" disabled={pending || !chosen.length || !aside} onClick={() => act("aside", aside)}>Set aside</Button>
            </span>
            {rows.some((r) => r.decision && chosen.includes(r.id)) && <Button size="sm" look="quiet" disabled={pending} onClick={() => act("undo", "")}>Undo the decision</Button>}
            {pending && <Spinner />}
          </div>
          {held > rows.length && keep && <p className="text-sm">Or decide all {held.toLocaleString("en-US")} held voters at once: <Button size="sm" look="quiet" disabled={pending} onClick={() => run(() => decideHeldAction(id, "keep", keep))}>Count all of them</Button></p>}
          {error && <Notice kind="problem" live>{error}</Notice>}
        </div>
      )}
      <ul>
        {rows.map((r) => {
          const [tone, label] = r.decision ? STATUS[r.decision === "keep" ? "counted" : "aside"] : STATUS[r.status];
          const on = chosen.includes(r.id);
          return (
            <li key={r.id} className={cx("flex gap-4 border-b border-line py-3", on && "bg-blue-wash")}>
              {open && <input type="checkbox" className="mt-1 size-5 shrink-0" aria-label={`Choose ${r.who}`} checked={on} onChange={() => setChosen(on ? chosen.filter((x) => x !== r.id) : [...chosen, r.id])} />}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="font-semibold">{r.who}</b><Tag tone={tone}>{label}</Tag>{truth && r.invented && <Tag tone="white">In truth: {truth[r.invented]}</Tag>}<span className="text-sm text-muted">{r.at}{r.place && `, ${r.place}`}</span></p>
                {(r.reasons.length > 0 || r.sameDevice > 1 || r.sameNetwork > 1) && <p className="mt-1 text-sm">{[...r.reasons.map((x) => REASON_TEXT[x] ?? x), r.sameDevice > 1 && `${r.sameDevice} voters share this device`, r.sameNetwork > 1 && `${r.sameNetwork} share this connection`].filter(Boolean).join(" · ")}</p>}
                {r.decision && r.decidedReason && <p className="mt-1 text-sm text-muted">Decided by you: {why(r.decidedReason)}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
