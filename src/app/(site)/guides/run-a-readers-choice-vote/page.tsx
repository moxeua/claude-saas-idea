import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { Scroll } from "@/components/ui";
import { guideMeta } from "../list";

export const metadata = guideMeta("run-a-readers-choice-vote");

export default function Page() {
  return (
    <GuidePage slug="run-a-readers-choice-vote" lead="Readers name their favorites, then vote on the finalists. That is all a reader sees. This is the rest." next={{ title: "See the whole thing with invented voters first", text: "Create a ballot from a ready list, fill a private copy with 1,200 made-up voters, and go through the count before your town does.", href: "/signup?from=guide", label: "Make a ballot" }}>
      <h2>1. Decide what it is for</h2>
      <p>A vote can earn money, bring in readers, or build a mailing list. It can do all three, but one of them wins whenever you have to choose. If money comes first, you need many categories that businesses care about. If readers come first, you need a ballot that one person can finish on a phone.</p>

      <h2>2. Choose the categories</h2>
      <p>Start with what your town argues about. Then add the trades that spend money on advertising: dentists, real estate, home repair, cars. Leave out every category in which you cannot name three serious candidates. The <Link href="/tools/categories">category list</Link> has 175 to pick from, and <Link href="/guides/how-many-categories">this calculation</Link> tells you when you have too many.</p>

      <h2>3. Set the calendar</h2>
      <p>There is no agreed length. These are real ones:</p>
      <Scroll label="How long others take">
        <table className="min-w-xl">
          <thead><tr><th>Who</th><th>Nominations</th><th>Break</th><th>Voting</th></tr></thead>
          <tbody>
            <tr><td><Out href="https://uplandsoftware.com/secondstreet/wp-content/uploads/sites/47/Guide_SS_Ballot-Best-Practices_web-1.pdf">Second Street’s advice</Out></td><td>3 to 4 weeks</td><td>At least 3 weeks</td><td>3 to 4 weeks</td></tr>
            <tr><td><Out href="https://www.dominionpost.com/rc-faq/">The Dominion Post</Out></td><td>May 13 to 27</td><td>8 weeks</td><td>July 21 to 31</td></tr>
            <tr><td><Out href="https://www.summitdaily.com/about-us/about-the-best-of-summit-contest/">Summit Daily</Out></td><td>June 26 to July 3</td><td>2 weeks</td><td>July 17 to 31</td></tr>
          </tbody>
        </table>
      </Scroll>
      <p>The break matters more than it looks. In it you tidy up the names, tell the finalists, and sell. A long vote gives businesses time to ask their customers. It also gives everyone time to get bored, and gives a cheat time to work slowly.</p>

      <h2>4. Write the rules before anyone asks</h2>
      <p>How often can a reader vote? Can your own staff be nominated? What happens to votes that look bought? Answer it once, in public, before nominations open. The <Link href="/tools/rules">rules writer</Link> gives you a text to start from.</p>

      <h2>5. Take nominations, then tidy up</h2>
      <p>Readers will write the same pizzeria in nine ways. Join the spellings, take out the businesses that closed, and move the florist out of “Best Restaurant”. Write down what you removed and why, because somebody will ask why their business is missing.</p>
      <p>Then choose how many names go on. Second Street advises at least five for each category, or three in a small market. Take the most nominated ones, and stick to that even if a good client came sixth.</p>

      <h2>6. Tell the finalists</h2>
      <p>This is where most of your voters come from. Call or write to every finalist, congratulate them, and send a <Link href="/tools/poster">poster with a code</Link> and a picture to post. Do it for all of them, not only for those who buy something.</p>

      <h2>7. Watch the vote, but not the standings</h2>
      <p>Look at how many people voted and in which categories. Ask readers for the thin ones. <Link href="/guides/fake-votes">Watch for fake votes</Link> while it still helps. Try not to look at who leads: whatever you do afterwards will look as if you did it for them.</p>

      <h2>8. Close, check, count</h2>
      <p>Close at the time you announced. Then go through the doubtful votes, decide on each with a reason, and only then add up. In this order nobody can say that you threw out votes until the right business won.</p>

      <h2>9. Announce, and stay for the questions</h2>
      <p>Publish the winners together with the number of votes, how many you did not count, and what money could buy. <Link href="/guides/announce-the-winners">How to announce the winners</Link> has the details. The day after, answer the comments. Most of them want to know one thing, and <Link href="/guides/only-advertisers-win">there is a good answer to it</Link>.</p>

      <h2>What goes wrong most</h2>
      <ul>
        <li>Rules that change while people vote</li>
        <li>A tablet on the counter on which a whole shift votes</li>
        <li>Categories with eleven votes and a winner who tells everybody about it</li>
        <li>Wrong names in print. It happened to three dailies in Pennsylvania in 2012, <Out href="https://www.inquirer.com/philly/news/local/20120327_Newspapers_publish_apology_for_inaccurate_Readers__Choice_Awards.html">who apologized on the front page</Out></li>
      </ul>
    </GuidePage>
  );
}
