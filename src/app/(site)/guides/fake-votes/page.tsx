import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import data from "@/site/measured.json";
import { guideMeta } from "../list";

export const metadata = guideMeta("fake-votes");

export default function Page() {
  return (
    <GuidePage slug="fake-votes" lead="Votes with a working email address are for sale. One seller asked about $20 for a hundred of them when we looked in December 2026. A town award for the price of a dinner is tempting." next={{ title: "Let the browser do the counting", text: "Open your exported answers. The tool goes through all seven signs that a table can show.", href: "/tools/check-a-ballot", label: "Check a ballot" }}>
      <h2>Who does it</h2>
      <p>Seldom a villain. Most often it is a business that hands round one tablet, an employee who votes with every address in the family, or somebody who bought “a little push” and did not think of it as cheating. Then there are the people who do it for money. The first group is easy to find. The last one is not.</p>
      <p>It happens to serious publishers. OceanCity.com wrote in June 2026 that it had found <Out href="https://www.oceancity.com/best-of-ocean-city-how-we-keep-voting-fair-trusted/">votes that looked automated</Out>, and checked every category by hand.</p>

      <h2>Seven signs</h2>
      <p>The formulas are for a spreadsheet with one ballot in each row: time in column A, address in B, connection (IP address) in C, and the first category in D.</p>

      <h3>1. One mailbox, many spellings</h3>
      <p>Gmail treats <b>jo.smith</b>, <b>josmith</b> and <b>josmith+1</b> as one mailbox. <Link href="/guides/google-forms">This formula</Link> brings them together. <i>Misses:</i> people with several real mailboxes.</p>

      <h3>2. Throwaway addresses</h3>
      <p>Services that hand out a mailbox for ten minutes. Public lists name more than a hundred thousand of their domains. <i>Misses:</i> the domain that was registered last week.</p>

      <h3>3. A crowd on one connection</h3>
      <CopyText label="Ballots from the same connection as row 2" text="=COUNTIF(C:C,C2)" />
      <p>Look at anything above ten. Then look at what those ballots say. Forty teachers at one school vote for forty different bakeries. Forty ballots from the tablet on one counter agree on one name. <i>Misses:</i> anyone who switches between Wi-Fi and mobile data.</p>

      <h3>4. Copies</h3>
      <p>Eight ballots with the same twelve choices do not happen by chance. Join the choices of a row into one cell and count it, as above. <i>Misses:</i> cheats who fill in the rest at random.</p>

      <h3>5. The wrong place</h3>
      <p>Votes from another country are often relatives who moved away. It becomes a sign when one florist gets most of them.</p>

      <h3>6. The wrong rhythm</h3>
      <CopyText label="Minutes since the ballot before" text="=(A3-A2)*1440" />
      <p>People come in clumps: after the newsletter, at lunch, on Sunday evening. Ballots that arrive every three or four minutes through the night are work. <i>Misses:</i> a seller who adds random pauses.</p>

      <h3>7. The sudden rise</h3>
      <p>For each name, count votes by day and compare them with the rest of the category. If the florist has two votes a day for two weeks and then 90 in two days, while the others stay as they were, something happened. A seller in a hurry cannot avoid it. One who spreads the order over the whole vote can: in our own tests such an order showed in {data.cheats.slow.seen} of {data.cheats.slow.contests} votes. A short vote, two weeks rather than six, leaves less time for that.</p>
      <p>But it is the least certain one. In our own tests with invented voters, an honest vote had about {Math.round(data.rises / data.contests)} such rises that changed a place. A business had mailed its customers, that was all.</p>

      <h2>What to do with them</h2>
      <ol>
        <li><b>Decide by the ballot, not by the winner.</b> Cover the column with the names while you go through doubtful ballots. It protects you from yourself.</li>
        <li><b>Never remove votes because of one sign.</b> A hotel has guests from everywhere on one connection. A nursing home votes on one tablet. Two or three signs together are a reason.</li>
        <li><b>For a rise, ask the voters.</b> Write to those behind the rise and to as many other voters from the same category: “Did you vote? Yes or no.” Real readers should answer about equally often on both sides. Bought mailboxes are rarely read again. We expect that from how they are sold, and we have not measured it.</li>
        <li><b>Ask the voters of every first place too</b>, if you can. It is the only thing we know that finds an order spread thinly over weeks. Do it for all of them on the same day, so that nobody feels picked out.</li>
        <li><b>Write down the number and the reason</b>, and publish both with the winners.</li>
        <li><b>Do not accuse the business.</b> You know that votes were bought. You do not know by whom, and a rival or a fan can do it too. Take the votes out and leave it at that, unless you have it in writing.</li>
      </ol>

      <h2>What nobody can promise</h2>
      <p>There is no list, no formula and no software that finds everything. We built a patient seller to test our own checks, and <Link href="/how-the-count-works#misses">they stopped none of those votes</Link>. Be careful with anyone who tells you that their vote cannot be cheated.</p>
    </GuidePage>
  );
}
