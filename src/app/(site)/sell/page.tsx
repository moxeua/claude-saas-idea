import type { Metadata } from "next";
import Link from "next/link";
import { Out, TryIt } from "@/components/site/article";
import { Earn } from "@/components/site/earn";
import { LinkButton, Scroll, Tag } from "@/components/ui";
import { CALL_STATES, type CallState } from "@/lib/calls";
import { PLANS } from "@/lib/plans";
import { billingConnected } from "@/server/paddle";

export const metadata: Metadata = { title: "For the people who sell the ads", description: "What a best-of ballot gives your ad sales: four things to sell, a list of whom to call, a printed price list, and what to say when nobody can see who is ahead.", alternates: { canonical: "/sell" } };

const OFFERS: [string, string, React.ReactNode][] = [
  ["A bigger entry", "Until voting closes", "A picture, a line of text and a link beside the name. Others ask $75 to $199 for a category"],
  ["A category sponsor", "Until voting closes", "“Presented by” with a logo above one category. Others ask $350 to $450"],
  ["A ballot sponsor", "Until voting closes", "A logo and a link at the top of the whole ballot. We found no public price"],
  ["A winner’s package", "Once the winners are public", "Whatever you like to give: an ad in the winners’ issue, a plaque, a table at the party. Others ask $249 to $2,999"],
];
/** Names of the invented town. Numbers from 555-0100 to 555-0199 belong to nobody. */
const LIST: { name: string; in: string; state: CallState; phone: string; note: string; page?: boolean }[] = [
  { name: "Slate Street Pizza", in: "Pizza, Family Dinner", state: "yes", phone: "555-0117", note: "Entry sold, wants the sponsor price for next year", page: true },
  { name: "Orchard Dental", in: "Dentist", state: "maybe", phone: "555-0142", note: "Ask for Rita, not before 2", page: true },
  { name: "Quill Coffee", in: "Coffee Shop, Breakfast", state: "open", phone: "", note: "" },
  { name: "Garrity Auto", in: "Auto Repair", state: "no", phone: "555-0180", note: "Next year, he says" },
];
const SAID: [string, string][] = [
  ["“Am I winning?”", "“Nobody can see that, me included. It stays closed until the count is finished. That is why people will believe it if you win.”"],
  ["“So I have to pay to win?”", "“No. It is seen better, it says ‘Paid’, and it adds no vote. The count page shows how many winners bought something.”"],
  ["“Then what is it good for?”", "“For weeks people read your category who are about to choose a business like yours. It is an ad at that moment, whoever wins.”"],
];

export default function SellPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-2xl text-3xl sm:text-4xl">You sell the space, never the result</h1>
      <p className="mt-4 max-w-prose text-lg">For whoever sells the advertising at a paper. Four things to offer, a list of whom to call, a price list to print, and an answer for the business that asks whether it is winning.</p>
      <div className="mt-7 flex flex-wrap gap-3"><LinkButton href="/signup?from=sell" size="lg">Try it with your own list</LinkButton><LinkButton href="/sample" size="lg" look="plain">See the ballot</LinkButton></div>

      <section className="mt-20" aria-labelledby="offers">
        <h2 id="offers" className="text-2xl sm:text-3xl">What you can sell</h2>
        <Scroll label="What you can sell" className="mt-6 border-t-[3px] border-ink">
          <table className="w-full min-w-xl">
            <thead className="sr-only"><tr><th>What</th><th>When</th><th>What it is</th></tr></thead>
            <tbody>{OFFERS.map(([name, when, what]) => <tr key={name} className="border-b border-line align-baseline"><th scope="row" className="cell w-56 pl-0 text-left font-head text-lg font-extrabold">{name}</th><td className="cell w-52 text-muted">{when}</td><td className="cell pr-0">{what}</td></tr>)}</tbody>
          </table>
        </Scroll>
        <p className="mt-4 max-w-prose text-sm text-muted">The prices come from success stories that <Out href="https://lab.secondstreet.com/">Second Street</Out> chose for its own website. They show what worked for good sellers, not an average. <Link className="link" href="/guides/what-to-sell">More about prices</Link></p>
        <p className="mt-4 max-w-prose">You set the prices and how many places there are. A business orders on its own page and pays through your Stripe link, or you send an invoice and mark the order as paid. We take no share.</p>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="list">
        <div>
          <h2 id="list" className="text-2xl sm:text-3xl">Whom to call</h2>
          <p className="mt-4">Every business on the ballot stands in the list once, however many categories it is in. The ones that claimed their page come first, because they care already.</p>
          <p className="mt-3">Write down the number, the state and what they said. Next year the numbers and notes are still there.</p>
          <p className="mt-3">A seller can have an account that sees this list and the orders, and no voters.</p>
        </div>
        <figure>
          <div className="sheet px-5 py-2">
            <ul>
              {LIST.map((r) => (
                <li key={r.name} className="grid gap-x-6 gap-y-1 border-b border-line py-3.5 last:border-0 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)]">
                  <div><p className="flex flex-wrap items-center gap-2 font-semibold">{r.name}{r.page && <Tag>Has a page</Tag>}</p><p className="text-sm text-muted">{r.in}</p></div>
                  <p className="text-sm"><b className="block">{CALL_STATES[r.state]}</b>{r.phone}</p>
                  <p className="text-sm text-muted">{r.note}</p>
                </li>
              ))}
            </ul>
          </div>
          <figcaption className="mt-3 text-sm text-muted">Four lines of a call list. The businesses are invented.</figcaption>
        </figure>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="sealed">
        <div>
          <h2 id="sealed" className="text-2xl sm:text-3xl">What you lose, and what to say</h2>
          <p className="mt-4">With us nobody at the paper can see who is ahead. So you cannot call and say &ldquo;you are twenty votes behind&rdquo;. If that call pays for your vote today, we are the wrong tool.</p>
          <p className="mt-3">What you get for it: no business can say that you called the loser first.</p>
        </div>
        <dl className="border-t-[3px] border-ink">{SAID.map(([when, words]) => <div key={when} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="font-head text-lg font-extrabold">{when}</dt><dd>{words}</dd></div>)}</dl>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-8 lg:grid-cols-2" aria-labelledby="sum">
        <div>
          <h2 id="sum" className="text-2xl sm:text-3xl">What could come in</h2>
          <p className="mt-4 max-w-prose">We cannot tell you. No paper has sold with Fairest yet. Put in what your smallest ad costs, and how many businesses you reach in a week.</p>
          <p className="mt-3 max-w-prose">Selling needs the Town plan or a bigger one: ${PLANS.town.yearly} a year, or ${PLANS.town.monthly} a month.{!billingConnected() && " They are not on sale yet. Until then you can build the ballot and the call list on the free plan, and try a practice run."}</p>
        </div>
        <Earn />
      </section>

      <TryIt title="What would yours look like?" text="Paste last year’s winners. The ballot and the call list are there a minute later, and nobody else sees them." href="/signup?from=sell-end" label="Make your ballot" />
    </div>
  );
}
