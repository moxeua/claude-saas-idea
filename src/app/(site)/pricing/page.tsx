import type { Metadata } from "next";
import Link from "next/link";
import { PricingPlans } from "@/components/site/plan-table";
import { Notice } from "@/components/ui";
import { PLANS, REFUND_DAYS } from "@/lib/plans";
import { num } from "@/lib/words";
import { billingConnected } from "@/server/paddle";

export const metadata: Metadata = { title: "Pricing", description: `Free up to ${PLANS.free.voters} voters a year. From $${PLANS.town.yearly / 12} a month, paid yearly, with selling included and no share of your sales.`, alternates: { canonical: "/pricing" } };

const EVERYWHERE = [
  "As many categories and names as you need, up to 500 categories with 200 names each",
  "Nominations, voting and winners pages, at our address and on your own website",
  "The count page, the public record, and “check my vote”",
  "All checks, and second looks by mail",
  "Practice runs with invented voters",
  "Posters, pictures and badges for every business",
  "Downloads of every list, and of all votes added up by name and reason",
];
const questions = (onSale: boolean): [string, React.ReactNode][] => [
  ["What is a voter?", "One mailbox that confirmed its ballot, counted once per ballot. Somebody who votes every day for three weeks is one voter. Voters that are set aside do not use up your limit, so a flood of false votes costs you nothing. Voters of small polls count too. The year starts on January 1."],
  ["What happens in the middle of a vote when we reach the limit?", `Readers notice nothing. Votes keep counting, and we write to you at 80% and at 100%. ${onSale ? "To publish the winners you need the plan that covers the voters you had." : "Later, the winners will go up only on the plan that covers the voters you had. As long as no plan is on sale, they go up on the free one."} Only the Free plan stops: at ${num(PLANS.free.stop!)} voters it tells readers that this vote is full.`],
  [`We expect ${num(PLANS.free.voters * 2)} voters. Is Free enough?`, `For the vote, yes: it runs until ${num(PLANS.free.stop!)}. ${onSale ? `Above ${num(PLANS.free.voters)} you need Town before the winners can go up. We tell you as soon as it looks like that, and not on the evening before print.` : "And for the winners too, as long as no plan is on sale."}`],
  ["We run one vote a year. Why pay all year?", "Because nominations, voting, winners, badges and next year’s sales spread over many months, and one year costs less than eight single months. You can also pay by the month. What is public stays public either way."],
  ["Do you take a share of what we sell?", "No. Businesses pay you, through your own Stripe link or on your invoice. The money never passes through us."],
  ["Can I get my money back?", `Yes, in full, within ${REFUND_DAYS} days of your first payment, as long as you have not published winners or sold an entry on the plan. You ask for it on the billing page.`],
  ["What happens when I cancel?", "The plan works until the end of the time you paid for. Then the Free limits apply to new ballots. What is already public stays public."],
  ["Is tax included?", "No. Paddle sells the plans for us, adds the sales tax or VAT that applies to you, and sends the invoice."],
];

export default function PricingPage() {
  const onSale = billingConnected();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-2xl text-3xl sm:text-4xl">Pay by the size of your town</h1>
      <p className="mt-4 mb-9 max-w-prose text-lg">Every plan has the whole ballot and the whole count. You pay for more voters, more papers, and for selling entries and sponsors.</p>
      {!onSale && <Notice className="mb-8" title="Paid plans are not on sale yet">These are the planned prices. You can start on Free now, and nobody can be charged. Until the plans are on sale, your winners go up for free with up to {num(PLANS.free.stop!)} voters. Selling entries has to wait for them.</Notice>}
      <PricingPlans onSale={onSale} />
      <div className="mt-24 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section>
          <h2 className="text-2xl">In every plan, also the free one</h2>
          <ul className="mt-5 border-t-[3px] border-ink">
            {EVERYWHERE.map((x) => <li key={x} className="border-b border-line py-3">{x}</li>)}
          </ul>
        </section>
        <section>
          <h2 className="text-2xl">What you pay for</h2>
          <dl className="mt-5 border-t-[3px] border-ink">
            {([
              ["More voters", `Free stops at ${num(PLANS.free.stop!)}. On Town and City votes go on past the limit, and the winners go up when you are on the plan that fits. County is never held back.`],
              ["Selling", "Bigger entries for businesses and sponsors for categories, on every paid plan. We take no share."],
              ["A smaller mark", "“Counted with Fairest” stands large at the foot of a free ballot and small on a paid one."],
            ] as const).map(([name, text]) => <div key={name} className="border-b border-line py-3"><dt className="font-semibold">{name}</dt><dd className="mt-0.5 text-muted">{text}</dd></div>)}
          </dl>
        </section>
      </div>
      <div className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <h2 className="text-2xl">Questions about paying</h2>
        <dl className="border-t-[3px] border-ink">
          {questions(onSale).map(([q, a]) => (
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
