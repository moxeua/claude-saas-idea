import type { Metadata } from "next";
import Link from "next/link";
import { Out, TryIt } from "@/components/site/article";
import { Scroll } from "@/components/ui";
import { PLANS } from "@/lib/plans";
import { billingConnected } from "@/server/paddle";

export const metadata: Metadata = { title: "Fairest, VoterFly, Second Street, SurveyMonkey and Google Forms compared", description: "What each one does for a “best of” vote, what it costs, and when another one is the better choice. Read from their public pages in December 2026.", alternates: { canonical: "/compare" } };

const NF = <span className="text-muted">Not found on its public pages</span>;
const HEADS = ["Fairest", "VoterFly", "Second Street", "SurveyMonkey", "Google Forms"];
const rows = (): [string, React.ReactNode[]][] => [
  ["Price", [`Free to ${PLANS.free.voters} voters. Then from $${PLANS.town.yearly / 12} a month paid yearly, or $${PLANS.town.monthly} month by month${billingConnected() ? "" : " (not on sale yet)"}`, <>From $39 a month, paid yearly, on <Out href="https://voterfly.com/">its site</Out>. Month by month, <Out href="https://g2.com/products/voterfly/pricing">G2</Out> lists $19, $39 and $129</>, <>Not public. <Out href="https://uplandsoftware.com/secondstreet/">Request a demo</Out></>, <>Free with 10 questions. $39 a month paid yearly, or $149 month by month (<Out href="https://www.surveymonkey.com/pricing/individual/details/">its prices</Out>)</>, "Free"]],
  ["Start on your own", ["Yes", "Book a demo", "Request a demo", "Yes", "Yes"]],
  ["Nominate, then vote", ["Yes", "Yes", "Yes", "Two surveys, and tidying up by hand", "Two forms, and tidying up by hand"]],
  ["How a voter is confirmed", ["Six digits by email", "Email, Google or Facebook", "Email", <>By a cookie in the browser. Clearing it <Out href="https://help.surveymonkey.com/en/send/allowing-multiple-responses/">allows another answer</Out></>, "Google account, or not at all"]],
  ["Checks for false votes", ["A reason for every vote that does not count, sudden rises, second looks", "Connection, device, and methods it does not disclose", <>Another company checks addresses (<Out href="https://lab.secondstreet.com/articles/selling-voting-phase/">its lab</Out>)</>, NF, "None"]],
  ["Can staff see who leads?", ["No, until the count is finished", NF, NF, "Yes, at any time", "Yes, at any time"]],
  ["Public proof of the count", ["Count page, public record, check my vote", NF, "The name of the company", "None", "None"]],
  ["Bigger entries and sponsors", ["On every paid plan", "Yes. On G2, entries need the $129 plan", "Yes", "No", "No"]],
  ["Vote by text message", ["No", NF, "Yes", NF, "No"]],
  ["Photo contests, quizzes, prize draws", ["No", NF, "Yes, more than a dozen kinds", "Quizzes", "No"]],
  ["Your own web address", ["Ballot inside a page of your site", "Yes", "Yes", "Inside a page of your site", "Inside a page of your site"]],
  ["A person who plans it with you", ["Answers by email", "Planning sessions", "Training and a large library of examples", NF, "No"]],
];

const CHOOSE: [string, React.ReactNode][] = [
  ["Take Google Forms", <>for a dozen categories, a few hundred voters and nothing for sale. We wrote down <Link key="g" className="link" href="/guides/google-forms">how to set it up so that it holds</Link>.</>],
  ["Take SurveyMonkey", "if you pay for it anyway and nobody has a reason to vote twice. When a win is worth something to a business, a cookie is not enough."],
  ["Take Second Street", "if you run contests all year, want quizzes, brackets and prize draws from one place, and want people who train your sales team."],
  ["Take VoterFly", "if you want voters to sign in with Google or Facebook, or the vote on your own domain. It has run votes for years. We are new."],
  ["Take Fairest", "if readers doubt your winners, if you want to try everything tonight without a call, or if you want your own staff out of the standings."],
];

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-3xl text-3xl sm:text-4xl">How Fairest compares</h1>
      <p className="mt-4 max-w-prose text-lg">We make one of these, so check for yourself. Everything about the others comes from their public pages, read on December 23 and 24, 2026. What we did not find there may still exist. <Link className="link" href="/guides/what-voterfly-and-second-street-cost">What VoterFly and Second Street cost</Link>, in more detail.</p>
      <p className="mt-8 -mb-8 text-sm text-muted sm:hidden">Swipe the table sideways to see the others.</p>
      <Scroll label="Comparison" className="mt-10 border-t-[3px] border-ink">
        <table className="w-full min-w-6xl text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="cell pl-0"><span className="sr-only">Feature</span></th>
              {HEADS.map((h, i) => <th key={h} className={i === 0 ? "cell w-1/6 bg-blue-wash text-left font-head text-base font-extrabold" : "cell w-1/6 text-left font-head text-base font-extrabold"}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows().map(([name, cells]) => (
              <tr key={name} className="border-b border-line align-top">
                <th scope="row" className="cell pl-0 text-left font-semibold">{name}</th>
                {cells.map((c, i) => <td key={i} className={i === 0 ? "cell bg-blue-wash" : "cell"}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <h2 className="text-2xl">Which one to take</h2>
        <dl className="border-t-[3px] border-ink">
          {CHOOSE.map(([name, text]) => (
            <div key={name} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <dt className="font-head text-lg font-extrabold">{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="mt-10 max-w-prose">There are more: Optimum has its own staff look at the votes and signs a notarized certificate. Revfluent, CitySpark and Clarfire make ballots for publishers too. If something here is wrong or out of date, <Link className="link" href="/support">tell us</Link> and we correct it.</p>
      <TryIt title="The quickest comparison" text="Look at a finished vote, from the ballot to the count page. The town is invented, and the same program counted it." href="/sample" label="Open the sample" />
    </div>
  );
}
