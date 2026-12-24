import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { Scroll } from "@/components/ui";
import { guideMeta } from "../list";

export const metadata = guideMeta("what-to-sell");

export default function Page() {
  return (
    <GuidePage slug="what-to-sell" lead="The vote is free for readers and for every nominee. Businesses still pay for being seen in it. These are the things that others sell, with the prices we could find." next={{ title: "Sell entries and sponsors on the ballot itself", text: "With Fairest businesses order on their own page and pay through your Stripe link or on your invoice. You keep all of it.", href: "/pricing", label: "See the plans" }}>
      <h2>Four things, from first to last</h2>
      <Scroll label="What others sell and for how much">
        <table className="min-w-xl">
          <thead><tr><th>What</th><th>Best sold</th><th>Prices we found</th></tr></thead>
          <tbody>
            <tr><td><b>A bigger entry</b> with a picture, a line of text and a link</td><td>Before voting opens, so that it stands there for the whole vote</td><td>$75 to $199 for a category</td></tr>
            <tr><td><b>A category sponsor</b>, named above the race</td><td>Before nominations open</td><td>$350 to $450. Las Vegas Review-Journal in 2022: <Out href="https://www.casino.org/vitalvegas/all-your-awkward-best-of-las-vegas-awards-questions-answered/">$3,500 for a main category</Out></td></tr>
            <tr><td><b>A sponsor of the whole vote</b></td><td>First, before the vote is announced</td><td>We found none in public</td></tr>
            <tr><td><b>Packages for finalists and winners</b>: an ad in the winners’ issue, a plaque, tickets</td><td>After the count</td><td>$249 to $2,999</td></tr>
          </tbody>
        </table>
      </Scroll>
      <p>You can still sell the first three until voting closes. Whoever buys later is seen for a shorter time.</p>
      <p className="text-sm text-muted">Prices without a link come from success stories chosen by <Out href="https://lab.secondstreet.com/">Second Street</Out>, a company that sells software for such votes. Read them as what worked for good sellers, not as an average.</p>

      <h2>What to charge the first time</h2>
      <p>Look at what the same businesses pay you today. A bigger entry stands for weeks on a page that the whole town opens, next to direct competitors. If your smallest ad costs $60, start at $60 to $90. You can raise it next year. You cannot lower it without explaining.</p>
      <p>Do the sum before you call anyone. Eighty categories with five finalists are 400 entries. If one in fifteen buys at $75, that is $2,000. Whether one in fifteen will buy depends on your calls, not on the software. Put in your own numbers <Link href="/#earn">here</Link>.</p>

      <h2>Whom to call first</h2>
      <ol>
        <li><b>Finalists who do something already.</b> Whoever prints your poster or shares the ballot cares about winning.</li>
        <li><b>Categories with a close race and good margins.</b> Dentists, roofers, real estate agents, car dealers.</li>
        <li><b>Last year’s winners.</b> They have something to lose.</li>
        <li><b>Businesses that are finalists in three categories.</b> Offer them one price for all.</li>
      </ol>

      <h2>What costs you trust</h2>
      <p>Everything you sell will be held against the result by somebody. That is no reason not to sell. It is a reason to sell only what you can explain in one sentence.</p>
      <ul>
        <li><b>Fine:</b> being seen better, marked as paid. A sponsor who is not in the race they sponsor.</li>
        <li><b>Risky:</b> a sponsor inside their own category. Say no, or say it in large letters.</li>
        <li><b>Risky:</b> selling to winners before the public knows who won. They will tell someone, and then your sales team knew first.</li>
        <li><b>Never:</b> a place on the ballot, a vote, a better position in the list, or a word to a business about how it is doing.</li>
      </ul>
      <p>The opposite trouble exists as well. A Missouri publisher warns others about <Out href="https://mopress.com/stories/should-newspapers-hold-a-readers-choice-contest,39267">businesses that bought ads, did not win, and were unhappy</Out>. Put it into the order: “This does not add votes.”</p>

      <h2>After the winners</h2>
      <p>A badge for the winner’s website costs you nothing and brings visitors back for a year. Give it away. Sell the things that cost you something: paper, plaques, an evening with food. And print the whole list of winners for everyone, not only those who bought an ad next to it.</p>
    </GuidePage>
  );
}
