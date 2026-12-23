import Link from "next/link";
import { LiveDocket } from "@/components/site/live-docket";
import { PlanTable } from "@/components/site/plan-table";
import { LedgerExample, RefusalExample, ReviewExample } from "@/components/site/examples";
import { LinkButton } from "@/components/ui";

const FAQ: [string, React.ReactNode][] = [
  ["Does it check if a person or mailbox is real?", "No. Passmuster compares the file with the spec. It finds broken, personal, throwaway and mistyped addresses, but it does not contact anyone. If your client requires verified mailboxes, run a verification service as well."],
  ["What if a job title is unclear?", "Then it is not guessed. Titles such as “Network Lead” go to the yellow copy with the reason, and you decide. Your decision is kept with the lead."],
  ["Does my client need an account?", "No. They open a link, see the leads, download the file in their own column order, and refuse what does not fit. If the client only works in their own portal, record the delivery and upload their rejection report instead."],
  ["Do I have to change how my files look?", "No. Any CSV or Excel file works, with any column names. You save the column order each client wants, once."],
  ["Is my lead data used for anything else?", <>No. It is not sold, shared, or compared between customers. Lead details are encrypted with a key for your workspace and emptied after a period you choose. <Link href="/security" className="link">How data is protected</Link></>],
  ["What happens after the trial?", "The workspace moves to the Free plan. Nothing is deleted, and there is nothing to cancel, because you did not give a card."],
];

export default function Home() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-x-12 gap-y-10 px-4 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="lg:pt-6">
          <h1 className="text-3xl sm:text-4xl">Check every lead against the client&apos;s spec before you deliver it</h1>
          <p className="mt-5 max-w-prose text-lg text-muted">For content syndication vendors, publishers and lead agencies who are paid per accepted lead. Find the wrong titles, the duplicates and the fifth lead from the same company before your client does. Then keep one count of refusals, replacements and what you can bill.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton href="/backtest" size="lg">
              Test a past delivery
            </LinkButton>
            <LinkButton href="/signup" size="lg" look="plain">
              Start free
            </LinkButton>
          </div>
          <p className="mt-3 max-w-prose text-sm text-muted">The test compares a file you already sent with the refusals you got back. It runs in your browser, without an account.</p>
        </div>
        <LiveDocket />
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6" aria-labelledby="how">
        <h2 id="how" className="max-w-2xl text-2xl sm:text-3xl">After the check, the argument about refusals gets shorter</h2>
        <div className="mt-10 grid gap-x-10 gap-y-14 lg:grid-cols-2">
          <Step title="The client decides on one page" text="Your client opens a link, sees which rules every lead was checked against, and refuses the ones that do not fit, with a reason. When the review period in your agreement ends, the rest counts as accepted.">
            <ReviewExample />
          </Step>
          <Step title="Every refusal is held next to the spec" text="Passmuster says whether the file supports the reason. If it does not, you have the values and the rule in front of you when you answer.">
            <RefusalExample />
          </Step>
        </div>
        <div className="mt-14 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <h3 className="text-xl">One count both sides can use</h3>
            <p className="mt-2 max-w-prose text-muted">Accepted, refused, replacements owed, replacements sent, and the amount to bill. Download the statement with every lead and every reason, and attach it to the invoice.</p>
          </div>
          <LedgerExample />
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6" aria-labelledby="rules">
        <div className="sheet grid gap-10 p-6 sm:p-10 lg:grid-cols-2">
          <div>
            <h2 id="rules" className="text-2xl">What it finds in a file</h2>
            <ul className="mt-5 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {["Job level and department", "Accepted and refused titles", "Country and state", "Company size and industry", "Target account lists", "Do-not-send lists", "Leads per company", "Same person twice, also in past deliveries", "Personal, shared and throwaway emails", "Mistyped email addresses", "Impossible phone numbers", "Empty required fields", "Leads that are too old", "Answers to your questions", "Test entries"].map((x) => (
                <li key={x} className="border-b border-line pb-2">
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl">What no file can show</h2>
            <ul className="mt-5 grid gap-2.5">
              {["Whether a mailbox still exists", "Whether the person changed jobs last week", "Whether your client already has the contact, unless they give you a list", "Whether the person remembers asking for the content"].map((x) => (
                <li key={x} className="border-b border-line pb-2">
                  {x}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-muted">Clients refuse leads for these reasons too, so nothing here promises zero refusals. The backtest shows, on your own data, how many you could have caught.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6" aria-labelledby="pricing">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="pricing" className="text-2xl sm:text-3xl">Pay for the leads you check</h2>
          <Link href="/pricing" className="link">
            Everything about pricing
          </Link>
        </div>
        <div className="mt-6">
          <PlanTable />
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-4xl px-4 sm:px-6" aria-labelledby="questions">
        <h2 id="questions" className="text-2xl sm:text-3xl">Questions</h2>
        <dl className="mt-6 border-t border-line">
          {FAQ.map(([q, a]) => (
            <div key={q} className="grid gap-x-10 gap-y-1 border-b border-line py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <dt className="font-head text-lg font-bold">{q}</dt>
              <dd>{a}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <LinkButton href="/backtest" size="lg">
            Test a past delivery
          </LinkButton>
          <p className="text-muted">
            Or read <Link className="link" href="/guides/lead-replacement-terms">what lead sellers promise to replace</Link>.
          </p>
        </div>
      </section>
    </>
  );
}

function Step({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <h3 className="text-xl">{title}</h3>
      <p className="mt-2 mb-6 max-w-prose text-muted">{text}</p>
      {children}
    </div>
  );
}
