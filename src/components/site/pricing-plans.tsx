"use client";
import { useState } from "react";
import { cx } from "../ui";
import { PlanTable } from "./plan-table";

export function PeriodSwitch({ yearly, onChange }: { yearly: boolean; onChange: (yearly: boolean) => void }) {
  return (
    <fieldset className="flex w-fit rounded border border-edge bg-white p-1">
      <legend className="sr-only">Pay by</legend>
      {[false, true].map((y) => (
        <label key={String(y)} className={cx("inline-flex min-h-10 cursor-pointer items-center rounded px-4 text-sm font-semibold has-focus-visible:outline-3 has-focus-visible:outline-action", yearly === y && "bg-ink text-white")}>
          <input type="radio" name="interval" className="sr-only" checked={yearly === y} onChange={() => onChange(y)} />
          {y ? "Yearly, 2 months free" : "Monthly"}
        </label>
      ))}
    </fieldset>
  );
}

export function PricingPlans() {
  const [yearly, setYearly] = useState(false);
  return (
    <div className="grid gap-4">
      <PeriodSwitch yearly={yearly} onChange={setYearly} />
      <h2 className="sr-only">Plans</h2>
      <PlanTable yearly={yearly} />
    </div>
  );
}
