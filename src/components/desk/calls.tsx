"use client";
import { useState } from "react";
import { saveCallAction } from "@/app/app/desk-actions";
import { CALL_STATES, type CallState } from "@/lib/calls";
import { cx, Tag } from "../ui";
import { useAction } from "../forms";

export interface CallLine { key: string; name: string; categories: string[]; page: "none" | "asked" | "has"; bought: string | null; places: { category: string; place: number }[]; state: CallState; phone: string; note: string }
const PLACE = ["", "First", "Second", "Third"];

/** One line per business. Each field is saved when the seller leaves it, because nobody presses a button in the middle of a call. */
export function CallList({ id, rows }: { id: string; rows: CallLine[] }) {
  return <ul className="border-t-[3px] border-ink">{rows.map((r) => <Line key={r.key} id={id} r={r} />)}</ul>;
}

function Line({ id, r }: { id: string; r: CallLine }) {
  const [now, setNow] = useState({ state: r.state, phone: r.phone, note: r.note });
  const [stored, setStored] = useState(now);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const save = (next: typeof now) => {
    setNow(next);
    if (next.state === stored.state && next.phone === stored.phone && next.note === stored.note) return;
    run(() => saveCallAction(id, r.key, next), () => { setStored(next); setSaved(true); });
  };
  const field = (name: "phone" | "note") => ({ name, value: now[name], onChange: (e: { target: { value: string } }) => { setSaved(false); setNow({ ...now, [name]: e.target.value }); }, onBlur: () => save(now) });
  const digits = now.phone.replace(/[^\d+]/g, "");
  return (
    <li className={cx("grid items-start gap-x-6 gap-y-3 border-b border-line py-4 lg:grid-cols-[minmax(0,1fr)_10rem_11rem_minmax(0,1fr)]", now.state === "no" && "opacity-70")}>
      <div className="min-w-0">
        <p className="font-semibold">{r.name}</p>
        <p className="text-sm text-muted">{r.categories.join(", ")}</p>
        <p className="mt-1.5 flex flex-wrap gap-1.5 empty:hidden">
          {r.places.map((p) => <Tag key={p.category} tone="blue">{PLACE[p.place]} in {p.category}</Tag>)}
          {r.bought && <Tag tone="gold">Bought {r.bought}</Tag>}
          {r.page !== "none" && <Tag>{r.page === "has" ? "Has a page" : "Asked for its page"}</Tag>}
        </p>
      </div>
      <label className="grid gap-1 text-sm"><span className="text-muted">State</span><select className="field min-h-10" value={now.state} onChange={(e) => save({ ...now, state: e.target.value as CallState })}>{Object.entries(CALL_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="grid gap-1 text-sm"><span className="flex justify-between text-muted">Phone{digits.length > 5 && <a className="link" href={`tel:${digits}`}>Call</a>}</span><input className="field min-h-10" type="tel" maxLength={40} autoComplete="off" {...field("phone")} /></label>
      <label className="grid gap-1 text-sm"><span className="flex justify-between text-muted">Note<span role="status">{pending ? "Saving" : saved && !error ? "Saved" : ""}</span></span><input className="field min-h-10" maxLength={500} autoComplete="off" {...field("note")} /></label>
      {error && <p role="alert" className="text-sm font-semibold text-red-ink lg:col-span-4">{error}</p>}
    </li>
  );
}
