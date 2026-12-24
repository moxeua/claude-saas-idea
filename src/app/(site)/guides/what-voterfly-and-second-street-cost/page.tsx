import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { Scroll } from "@/components/ui";
import { PLANS } from "@/lib/plans";
import { billingConnected } from "@/server/paddle";
import { guideMeta } from "../list";

export const metadata = guideMeta("what-voterfly-and-second-street-cost");

const QUESTIONS = `1. What do we pay in the first year, with everything we need, and in the second?
2. Which plan do we need to sell bigger entries and sponsors? Do you take a share?
3. What happens when more people vote than the plan covers?
4. Can our staff see who is ahead while people vote?
5. Which votes did you not count last time, and what did you tell the readers about it?
6. Can we take our votes, names and advertisers with us when we leave? In which format?
7. How long is the contract, and until when can we cancel it?`;

export default function Page() {
  return (
    <GuidePage slug="what-voterfly-and-second-street-cost" lead="One publishes a price from which it starts. The other wants to talk first. This is what their public pages say, read on December 24, 2026. We make a competing tool, so follow the links." next={{ title: "Feature by feature", text: "Five tools next to each other, with what we did not find marked as such.", href: "/compare", label: "Open the comparison" }}>
      <h2>In short</h2>
      <Scroll label="Prices">
        <table className="min-w-2xl">
          <thead><tr><th>Tool</th><th>What it costs</th><th>Can you start without a call?</th></tr></thead>
          <tbody>
            <tr><td>VoterFly</td><td>From $39 a month, paid yearly, on <Out href="https://voterfly.com/">its website</Out>. It says that the price grows with the size of the community. <Out href="https://g2.com/products/voterfly/pricing">G2</Out> lists $19, $39 and $129 a month</td><td>No, you book a demo</td></tr>
            <tr><td>Second Street</td><td>No public price. <Out href="https://uplandsoftware.com/secondstreet/">Its page</Out> asks you to request a demo</td><td>No</td></tr>
            <tr><td>Fairest (ours)</td><td>Free to {PLANS.free.voters} voters a year. Then ${PLANS.town.yearly / 12} a month paid yearly, or ${PLANS.town.monthly} month by month{billingConnected() ? "" : ". The paid plans are not on sale yet"}</td><td>Yes</td></tr>
          </tbody>
        </table>
      </Scroll>

      <h2>VoterFly</h2>
      <p>The three plans on G2 differ mostly in what you can sell and how much you can ask:</p>
      <ul>
        <li><b>Lite, $19 a month.</b> Up to eight categories. That is a poll of the week, not a ballot for a town.</li>
        <li><b>Balanced, $39 a month.</b> As many categories as you like, with sponsors and advertising.</li>
        <li><b>Sales Pro, $129 a month.</b> Adds the sale of bigger profiles for businesses.</li>
        <li><b>Custom.</b> On request.</li>
      </ul>
      <p>G2 says that there is no free trial. If you plan to sell bigger entries, compare with the $129 and not with the $39: over a year that is $1,548.</p>

      <h2>Second Street</h2>
      <p>It belongs to Upland Software and does much more than ballots: quizzes, brackets, photo contests, prize draws, mail. Reviewers on <Out href="https://www.g2.com/products/upland-second-street/reviews">G2</Out> put it in the highest of the site’s five price classes, and say that it took about a month to set up and seven months to pay for itself. That is an average of opinions, not a price. We found no amount that Second Street itself stands behind, so we do not guess one.</p>
      <p>It can be worth it. If you run a contest every month and have somebody whose job it is to sell them, a ballot tool alone will feel small.</p>

      <h2>What the price does not tell you</h2>
      <p>For a yearly vote the tool is seldom the big cost. The big ones are the hours of the person who tidies up the names, and what you do not sell because nobody called. So ask how names are merged, and who makes the list of businesses to call.</p>
      <p>The other cost comes later, when a reader says that the vote was bought. <Link href="/guides/only-advertisers-win">What do you show them then?</Link></p>

      <h2>Questions for the call</h2>
      <CopyText label="Take these along" text={QUESTIONS} />
      <p>Get the first three answers in writing. If we have something wrong here, <Link href="/support">tell us</Link> and we correct it.</p>
    </GuidePage>
  );
}
