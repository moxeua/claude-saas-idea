import type { Metadata } from "next";
import Link from "next/link";
import { PricingPlans } from "@/components/site/plan-table";
import { Notice, Scroll } from "@/components/ui";
import { PLAN_LIST, PLANS, REFUND_DAYS } from "@/lib/plans";
import { num } from "@/lib/words";
import { billingConnected } from "@/server/services/billing";

export const metadata: Metadata = { title: "Pricing", description: `Free up to ${PLANS.free.voters} voters a year. From $${PLANS.town.yearly / 12} a month, paid yearly, with selling included and no share of your sales.`, alternates: { canonical: "/pricing" } };

type P = (typeof PLAN_LIST)[number];
const ROWS: [string, (p: P) => string][] = [
  ["Categories and names", () => "No limit*"],
  ["Nominations, voting, winners pages", () => "Yes"],
  ["Count page, record, check my vote", () => "Yes"],
  ["Checks and second looks", () => "Yes"],
  ["Practice runs", () => "Yes"],
  ["Posters, pictures and badges for shops", () => "Yes"],
  ["On your own website", () => "Yes"],
  ["Downloads of everything", () => "Yes"],
  ["Bigger entries and sponsors", (p) => (p.selling ? "Yes, we take no share" : "No")],
  ["Our name at the foot of the ballot", (p) => (p.id === "free" ? "Large" : "Small")],
  ["Over the voter limit", (p) => (p.stop ? `Stops at ${num(p.stop)} voters` : p.id === "county" ? "Never held back" : "Votes count, winners wait for the next plan")],
];
const FAQ: [string, React.ReactNode][] = [
  ["What is a voter?", "One mailbox that confirmed its ballot, counted once per ballot. Somebody who votes every day for three weeks is one voter. Voters that are set aside do not use up your limit, so a flood of false votes costs you nothing."],
  ["What happens in the middle of a vote when we reach the limit?", `Readers notice nothing. Votes keep counting, and we write to you at 80% and at 100%. To publish the winners you need the plan that covers the voters you had. Only the Free plan stops: at ${num(PLANS.free.stop!)} voters it tells readers that this vote is full.`],
  ["We run one vote a year. Why pay all year?", "Because nominations, voting, winners, badges and next year’s sales spread over many months, and one year costs less than eight single months. If you only want the vote itself, pay by the month and cancel after the winners are out. Your ballot, the winners and the count page stay online."],
  ["Do you take a share of what we sell?", "No. Shops pay you, through your own Stripe link or on your invoice. The money never passes through us."],
  ["Can I get my money back?", `Yes, in full, within ${REFUND_DAYS} days of your first payment, as long as you have not published winners or sold an entry on the plan. You ask for it on the billing page.`],
  ["What happens when I cancel?", "The plan works until the end of the time you paid for. Then the Free limits apply to new ballots. What is already public stays public."],
  ["Is tax included?", "No. Paddle sells the plans for us, adds the sales tax or VAT that applies to you, and sends the invoice."],
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-2xl text-3xl sm:text-4xl">Pay by the size of your town</h1>
      <p className="mt-4 mb-9 max-w-prose text-lg">Every plan has the whole ballot and the whole count. You pay for more voters, more papers, and for selling entries and sponsors.</p>
      {!billingConnected() && <Notice className="mb-8" title="Paid plans are not on sale yet">These are the planned prices. You can use the Free plan now, and nobody can be charged.</Notice>}
      <PricingPlans />
      <h2 className="mt-24 text-2xl">What is in each plan</h2>
      <Scroll label="Plans compared" className="mt-5 border-t-[3px] border-ink">
        <table className="w-full min-w-3xl text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="cell pl-0"><span className="sr-only">Feature</span></th>
              {PLAN_LIST.map((p) => <th key={p.id} className="cell font-head text-base">{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, value]) => (
              <tr key={label} className="border-b border-line">
                <th scope="row" className="cell pl-0 font-normal">{label}</th>
                {PLAN_LIST.map((p) => <td key={p.id} className={value(p) === "No" ? "cell text-muted" : "cell font-semibold"}>{value(p)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <p className="mt-3 text-sm text-muted">* Up to 500 categories with 200 names each, to keep the page usable for readers.</p>
      <div className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <h2 className="text-2xl">Questions about paying</h2>
        <dl className="border-t-[3px] border-ink">
          {FAQ.map(([q, a]) => (
            <div key={q} className="border-b border-line py-5">
              <dt className="font-head text-lg font-extrabold">{q}</dt>
              <dd className="mt-1.5 max-w-prose">{a}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-10">More than {PLANS.county.publications} papers, or a question we did not answer? <Link className="link" href="/support">Write to us</Link>. <Link className="link" href="/compare">How others compare</Link></p>
    </div>
  );
}
