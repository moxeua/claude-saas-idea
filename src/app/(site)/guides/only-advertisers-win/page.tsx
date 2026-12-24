import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { Scroll } from "@/components/ui";
import { guideMeta } from "../list";

export const metadata = guideMeta("only-advertisers-win");

const REPLY = `Fair question. We counted.
This year [NUMBER] businesses won first place. [NUMBER] of them advertised with us in the twelve months before voting opened. The other [NUMBER] did not.
[NUMBER] winners bought a bigger entry on the ballot. It is marked "Paid" and adds no votes.
The rules, and the votes we did not count, are here: [LINK]`;

export default function Page() {
  return (
    <GuidePage slug="only-advertisers-win" lead="Somebody writes it under the winners every year. A promise will not settle it. A number might." next={{ title: "Have the numbers ready before they ask", text: "Fairest counts bought entries by itself and locks your list of advertisers before voting opens. Both lines stand on the public count page.", href: "/sample/count", label: "See a count page" }}>
      <h2>You are not the only one</h2>
      <p>These publishers answered it on their own websites. We read the pages in December 2026.</p>
      <Scroll label="What publishers answered">
        <table className="min-w-xl">
          <thead><tr><th>Publisher</th><th>The answer</th><th>Kind</th></tr></thead>
          <tbody>
            <tr><td><Out href="https://harrisburgmagazine.com/addressing-false-criticisms-of-simply-the-best-competition/">Harrisburg Magazine</Out></td><td>A page of “false criticisms” and replies. Most winners did not advertise, it says</td><td>A claim, without the count</td></tr>
            <tr><td><Out href="https://bestofthepines.com/elementor-1322/">The Pilot, North Carolina</Out></td><td>Nearly the same page. Both use the same software company</td><td>A claim</td></tr>
            <tr><td><Out href="https://outsfl.com/from-the-newsroom/outsfls-your-choice-awards-voting-is-now-open">OutSFL</Out></td><td>“Let me be absolutely clear — this is not true.”</td><td>A denial</td></tr>
            <tr><td><Out href="https://www.lodinews.com/site/lodi_readers_choice_fact_page.html">Lodi News-Sentinel</Out></td><td>Advertising does not guarantee a win, and votes are not for sale</td><td>A denial</td></tr>
            <tr><td><Out href="https://www.225batonrouge.com/bestof225">225 Magazine</Out></td><td>Long-time advertisers have never won</td><td>An example</td></tr>
            <tr><td><Out href="https://missourisbest.co/faqs">Missouri Magazine</Out></td><td>Fewer than 3% of winners advertise</td><td>A count</td></tr>
          </tbody>
        </table>
      </Scroll>
      <p>Only the last one gives a reader something to hold. It also shows the weak spot of doing it alone: nobody outside can see how it was counted.</p>

      <h2>Why the suspicion is reasonable</h2>
      <p>Advertisers do win more often than chance in many towns, and not because anybody cheats. A business that advertises tends to be bigger and better known, and it is used to asking people for things. It hangs up the poster and mails its customers. So “there is no connection” is probably wrong, and a reader who knows two winners from your back page will not believe it.</p>
      <p>What you can say truthfully is narrower: money does not add votes, does not move names, and does not decide who is on the ballot. Then show it.</p>

      <h2>Count your winners in an hour</h2>
      <ol>
        <li><b>Take the list of advertisers from your billing system</b>, not from memory. Choose a period that ends before voting opened, for example twelve months, and write it down.</li>
        <li><b>List the first places.</b> Count each business once, even if it won three categories.</li>
        <li><b>Match them by hand.</b> The names on invoices are often company names. Look up the ones you are not sure about.</li>
        <li><b>Count bought entries separately.</b> Somebody who bought a bigger entry on the ballot is a different case from somebody who took an ad in March.</li>
        <li><b>Write down the numbers whatever they are.</b> If half of your winners advertise, say so and say why you think that is. A bad number that you publish yourself does less harm than a good one that somebody else takes apart.</li>
      </ol>

      <h2>A reply you can paste</h2>
      <CopyText label="For the comments" text={REPLY} />

      <h2>What makes it worse</h2>
      <ul>
        <li><b>Deleting the comment.</b> There will be a screenshot.</li>
        <li><b>Selling next to the result.</b> A page of “congratulations” ads bought by winners is good business, and the first thing a doubter will point to. Mark it as advertising, and say that it was sold after the count.</li>
        <li><b>Answering for a number nobody asked about.</b> “We had 100,000 votes” does not answer whether money mattered.</li>
        <li><b>Taking votes out in silence.</b> If your staff removed votes, say how many and why before someone else does.</li>
      </ul>

      <h2>Before the next vote</h2>
      <p>The strongest answer is one that you gave before the result was known. Fix the list of advertisers before voting opens and give a copy to someone outside. Publish the rules, with a part about money in it (the <Link href="/tools/rules">rules writer</Link> has one). And decide now that you will publish the count, before you know whether it flatters you.</p>
    </GuidePage>
  );
}
