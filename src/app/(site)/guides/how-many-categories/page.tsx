import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { Scroll } from "@/components/ui";
import { num } from "@/lib/words";
import { guideMeta } from "../list";

export const metadata = guideMeta("how-many-categories");

const SIZES = [300, 1_000, 3_000, 10_000];
const COUNTS = [25, 50, 100, 200];
const PICKS = 12;

export default function Page() {
  return (
    <GuidePage slug="how-many-categories" lead="Businesses want more categories, because each one is a chance to win. Readers want fewer. Arithmetic settles most of it." next={{ title: `Start from a list`, text: "175 categories in twelve groups. Tick the ones that fit your town and take them with you.", href: "/tools/categories", label: "Open the list" }}>
      <h2>The calculation</h2>
      <p>Guess how many people will vote, and how many categories an average person fills in. Multiply, and divide by the number of categories. That is what an average category gets. The real ones differ a lot: pizza gets five times as many votes as accountants.</p>
      <p>If every voter fills in {PICKS} categories, it looks like this:</p>
      <Scroll label="Votes in an average category">
        <table className="min-w-lg">
          <thead><tr><th>Voters</th>{COUNTS.map((c) => <th key={c}>{c} categories</th>)}</tr></thead>
          <tbody>{SIZES.map((v) => <tr key={v}><th scope="row">{num(v)}</th>{COUNTS.map((c) => { const n = Math.round((v * Math.min(PICKS, c)) / c); return <td key={c}>{num(n)}{n < 60 && <span className="text-muted">, too few</span>}</td>; })}</tr>)}</tbody>
        </table>
      </Scroll>
      <p className="text-sm text-muted">The {PICKS} is our assumption, not a measurement. After your first vote you will know your own number.</p>
      <h2>How few is too few?</h2>
      <p>Think of five names in a category with 60 votes. An even split is twelve each, and one family can turn the result. We would not print a winner from fewer than 20 votes at all, and Fairest prints no numbers below that. Between 20 and 60 a result is a hint. Above 100 it starts to mean something.</p>

      <h2>What others do</h2>
      <ul>
        <li>Summit Daily in Colorado asks about <Out href="https://www.summitdaily.com/about-us/about-the-best-of-summit-contest/">200 categories</Out> and takes out those with fewer than five nominees.</li>
        <li>Leader Publications in Missouri had <Out href="https://nnafoundation.org/i-thought-this-was-a-bit-wild-and-maybe-too-good-to-be-true-mdash-i-was-wrong">more than 130</Out> with 7,749 voters across four papers.</li>
        <li>Second Street, which sells such ballots, names no number. It advises <Out href="https://uplandsoftware.com/secondstreet/wp-content/uploads/sites/47/Guide_SS_Ballot-Best-Practices_web-1.pdf">six to eight groups at most</Out>, so that people find their way.</li>
      </ul>

      <h2>Four tests for a category</h2>
      <ol>
        <li><b>Can you name three serious candidates?</b> If not, it is an award for the only one.</li>
        <li><b>Would a reader have an opinion?</b> Everybody has one about breakfast. Few have one about hearing centers, and those few are often patients, which is fine if you know it.</li>
        <li><b>Is it one question?</b> “Best Bar and Grill or Pub” makes three kinds of people argue about one line.</li>
        <li><b>Would the winner hang it up?</b> “Best Parking Lot” is funny once.</li>
      </ol>

      <h2>For a first vote</h2>
      <p>Take 25 to 40. Your readers finish it, every category gets votes, and you can call every winner yourself. Next year add the ones that people asked for. It is much easier to add a category than to take one away from last year’s winner.</p>
      <p>To keep people from coming for a single friend, ask for a few filled-in categories before a ballot counts. Five is common. <Link href="/tools/rules">The rules writer</Link> has a line for it.</p>
    </GuidePage>
  );
}
