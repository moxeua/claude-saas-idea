"use client";
import { useState } from "react";
import { PLAN_LIST, usd, type Plan, type PlanId } from "@/lib/plans";
import { num } from "@/lib/words";
import { cx, LinkButton } from "../ui";

export function PeriodSwitch({ yearly, onChange }: { yearly: boolean; onChange: (yearly: boolean) => void }) {
  return (
    <fieldset className="flex w-fit rounded border border-edge bg-paper p-1">
      <legend className="sr-only">Pay by</legend>
      {[true, false].map((y) => (
        <label key={String(y)} className={cx("inline-flex min-h-10 cursor-pointer items-center rounded px-4 text-sm font-semibold has-focus-visible:outline-3 has-focus-visible:outline-blue", yearly === y && "bg-ink text-paper")}>
          <input type="radio" name="interval" className="sr-only" checked={yearly === y} onChange={() => onChange(y)} />
          {y ? "By the year, a third less" : "By the month"}
        </label>
      ))}
    </fieldset>
  );
}

const ROWS: { name: string; of: (p: Plan) => string }[] = [
  { name: "Voters a year", of: (p) => num(p.voters) },
  { name: "Votes stop at", of: (p) => (p.stop ? `${num(p.stop)} voters` : "Never") },
  { name: "Papers or magazines", of: (p) => num(p.publications) },
  { name: "Ballots and polls open at once", of: (p) => num(p.live) },
  { name: "People on the account", of: (p) => num(p.people) },
  { name: "Sell entries and sponsors", of: (p) => (p.selling ? "Yes" : "No") },
];
/** Four columns of a price list. On a phone, one plan after the other. */
export function PlanTable({ yearly, mark = "town", action, onSale = true }: { /** False as long as nothing can be bought. */ onSale?: boolean; yearly: boolean; mark?: PlanId; action?: (plan: Plan) => React.ReactNode }) {
  return (
    <ul className="grid border-t-[3px] border-ink sm:grid-cols-2 lg:grid-cols-4">
      {PLAN_LIST.map((p) => (
        <li key={p.id} className={cx("flex flex-col border-b border-line px-5 py-6 sm:border-r lg:last:border-r-0", p.id === mark && "bg-blue-wash")}>
          <h3 className="text-xl">{p.name}</h3>
          <p className="mt-0.5 min-h-11 text-sm text-muted">{p.for}</p>
          <p className="mt-3 min-h-20"><span className="font-head text-3xl font-extrabold">{usd(yearly ? p.yearly / 12 : p.monthly)}</span>{p.monthly > 0 && <span className="text-muted"> a month</span>}{p.monthly > 0 && <span className="block text-sm text-muted">{yearly ? `${usd(p.yearly)} paid once a year` : "paid every month"}</span>}</p>
          <dl className="mt-3 mb-6 text-sm">{ROWS.map((r) => <div key={r.name} className="flex justify-between gap-3 border-b border-line py-1.5"><dt>{r.name}</dt><dd className="font-semibold tabular-nums">{r.of(p)}</dd></div>)}</dl>
          <div className="mt-auto">{action ? action(p) : <LinkButton href={`/signup?from=pricing-${p.id}`} look={p.id === (onSale ? mark : "free") ? "primary" : "plain"} className="w-full">{p.id === "free" || onSale ? "Start free" : "Not yet. Start on Free"}</LinkButton>}</div>
        </li>
      ))}
    </ul>
  );
}
export function PricingPlans({ onSale }: { onSale: boolean }) {
  const [yearly, setYearly] = useState(true);
  return <div className="grid gap-5"><PeriodSwitch yearly={yearly} onChange={setYearly} /><h2 className="sr-only">Plans</h2><PlanTable yearly={yearly} onSale={onSale} /></div>;
}
