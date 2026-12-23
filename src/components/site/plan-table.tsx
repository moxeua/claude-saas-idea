import { PLAN_LIST } from "@/lib/plans";
import { cx, LinkButton } from "../ui";

export function PlanTable({ yearly = false, action }: { yearly?: boolean; action?: (plan: (typeof PLAN_LIST)[number]) => React.ReactNode }) {
  return (
    <ul className="grid border-t border-l border-line sm:grid-cols-2 lg:grid-cols-4">
      {PLAN_LIST.map((p) => (
        <li key={p.id} className={cx("flex flex-col border-r border-b border-line bg-sheet p-6", p.id === "team" && "bg-action-wash")}>
          <h3 className="text-lg">{p.name}</h3>
          <p className="mt-0.5 min-h-11 text-sm text-muted">{p.for}</p>
          <p className="mt-3">
            <span className="font-head text-3xl font-bold">${yearly ? p.yearly.toLocaleString("en-US") : p.monthly}</span>
            <span className="text-muted"> {p.monthly === 0 ? "" : yearly ? "a year" : "a month"}</span>
          </p>
          <ul className="mt-4 mb-6 space-y-1.5 text-sm">
            <li>
              <b>{p.leads.toLocaleString("en-US")}</b> checked leads a month
            </li>
            <li>{p.campaigns === null ? "Unlimited active campaigns" : `${p.campaigns} active campaigns`}</li>
            <li>{p.people === 1 ? "1 person" : `${p.people} people`}</li>
            <li>Client pages and statements</li>
            {p.unbranded && <li>Client pages without our name</li>}
            {p.api && <li>API</li>}
          </ul>
          <div className="mt-auto">
            {action ? (
              action(p)
            ) : (
              <LinkButton href="/signup" look={p.id === "team" ? "primary" : "plain"} className="w-full">
                {p.id === "free" ? "Start free" : "Start with a trial"}
              </LinkButton>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
