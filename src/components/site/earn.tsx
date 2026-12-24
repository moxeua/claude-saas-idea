"use client";
import { useId, useState } from "react";
import { usd } from "@/lib/plans";

const ROWS = [
  { key: "entries", name: "Bigger entries sold", max: 120, step: 1, price: "entryPrice", priceName: "Price of one", low: 25, high: 300, by: 5 },
  { key: "sponsors", name: "Category sponsors sold", max: 40, step: 1, price: "sponsorPrice", priceName: "Price of one", low: 50, high: 1000, by: 25 },
] as const;
/** The publisher's own arithmetic. We state no result of anyone. */
export function Earn() {
  const [v, setV] = useState({ entries: 10, entryPrice: 100, sponsors: 2, sponsorPrice: 350 });
  const id = useId();
  const total = v.entries * v.entryPrice + v.sponsors * v.sponsorPrice;
  const slide = (key: keyof typeof v, name: string, min: number, max: number, step: number, show: string) => (
    <div className="grid gap-1">
      <label htmlFor={`${id}${key}`} className="flex justify-between gap-4 text-sm"><span>{name}</span><b className="tabular-nums">{show}</b></label>
      <input id={`${id}${key}`} type="range" min={min} max={max} step={step} value={v[key]} onChange={(e) => setV({ ...v, [key]: Number(e.target.value) })} className="h-9 w-full accent-blue" />
    </div>
  );
  return (
    <div className="border-t-[3px] border-ink">
      {ROWS.map((r) => (
        <fieldset key={r.key} className="grid gap-x-10 gap-y-2 border-b border-line py-4 sm:grid-cols-2">
          <legend className="sr-only">{r.name}</legend>
          {slide(r.key, r.name, 0, r.max, r.step, String(v[r.key]))}
          {slide(r.price, r.priceName, r.low, r.high, r.by, usd(v[r.price]))}
        </fieldset>
      ))}
      <p className="flex flex-wrap items-baseline justify-between gap-x-6 py-5"><span>Sales before costs</span><output className="font-head text-3xl font-extrabold tabular-nums" aria-live="polite">{usd(total)}</output></p>
    </div>
  );
}
