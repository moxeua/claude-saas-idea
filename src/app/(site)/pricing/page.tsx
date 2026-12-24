import type { Metadata } from "next";
import Link from "next/link";
import { PricingPlans } from "@/components/site/pricing-plans";
import { Notice, Scroll } from "@/components/ui";
import { PLAN_LIST, REFERRAL_LEADS, REFERRAL_MONTHS, TRIAL_DAYS } from "@/lib/plans";
import { billingConnected } from "@/server/services/billing";

export const metadata: Metadata = { title: "Pricing", description: "Free for 250 leads a month. Paid plans from $59 a month for 2,500 leads. Every plan checks all rules and includes client pages and statements.", alternates: { canonical: "/pricing" } };

const n = (x: number) => x.toLocaleString("en-US");
const ROWS: [string, (p: (typeof PLAN_LIST)[number]) => string][] = [
  ["Checked leads a month", (p) => n(p.leads)],
  ["Active campaigns", (p) => (p.campaigns === null ? "Unlimited" : n(p.campaigns))],
  ["People", (p) => n(p.people)],
  ["Every rule in the spec", () => "Yes"],
  ["Target account and do-not-send lists", () => "Yes"],
  ["Client page for each delivery", () => "Yes"],
  ["Refusals, replacements and statements", () => "Yes"],
  ["Column order for each client", () => "Yes"],
  ["Client pages without our name", (p) => (p.unbranded ? "Yes" : "No")],
  ["API", (p) => (p.api ? "Yes" : "No")],
];
const FAQ: [string, React.ReactNode][] = [
  ["What counts as a checked lead?", "One person in one campaign. If you correct a file and check it again, or the same person turns up in a later file of that campaign, they are not counted twice. Leads that fail count too, because they were checked."],
  ["What happens when the leads are used up?", "New files wait until the first of the next month, or until you choose a bigger plan. Deliveries, client pages, refusals and downloads keep working. There are no charges for going over."],
  ["Can I cancel at any time?", "Yes, in the settings. The plan works until the end of the period you paid for, then the workspace moves to Free. Nothing is deleted."],
  ["Can I change plans?", "Yes. An upgrade works at once and you pay the difference for the rest of the period. You see the amount before you confirm."],
  ["Is tax included?", "No. Paddle, which sells the plans for us, adds the sales tax or VAT that applies to you and sends the invoice."],
  ["Can I get my money back?", "Write to support within 14 days of your first payment and you get it back in full."],
  ["Does a referral pay?", `Not in money. When a team you referred checks its first file, both of you get ${n(REFERRAL_LEADS)} extra leads a month for ${REFERRAL_MONTHS} months.`],
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="max-w-2xl text-3xl">Pay for the leads you check</h1>
      <p className="mt-3 mb-8 max-w-prose text-lg text-muted">
        Every account starts with {TRIAL_DAYS} days of the Team plan, without a card. After that it moves to Free, unless you choose a plan.
      </p>
      {!billingConnected() && (
        <Notice className="mb-6" title="Paid plans are not on sale yet">
          These are the planned prices. You can use the trial and the Free plan now, and nobody can be charged.
        </Notice>
      )}
      <PricingPlans />
      <h2 className="mt-20 text-2xl">Compare the plans</h2>
      <Scroll label="Plans compared" className="mt-5 border border-line bg-paper">
        <table className="w-full min-w-2xl text-sm">
          <thead>
            <tr className="border-b border-ink">
              <th className="cell">
                <span className="sr-only">Feature</span>
              </th>
              {PLAN_LIST.map((p) => (
                <th key={p.id} className="cell font-head text-base">
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, value]) => (
              <tr key={label} className="border-b border-line last:border-0">
                <th scope="row" className="cell font-normal">
                  {label}
                </th>
                {PLAN_LIST.map((p) => (
                  <td key={p.id} className={value(p) === "No" ? "cell text-muted" : "cell font-semibold"}>
                    {value(p)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <h2 className="mt-20 text-2xl">Questions about pricing</h2>
      <dl className="mt-5 max-w-4xl border-t border-line">
        {FAQ.map(([q, a]) => (
          <div key={q} className="grid gap-x-10 gap-y-1 border-b border-line py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <dt className="font-head text-lg font-bold">{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8">
        More than {n(PLAN_LIST.at(-1)!.leads)} leads a month? <Link className="link" href="/support">Write to us</Link>.
      </p>
    </div>
  );
}
