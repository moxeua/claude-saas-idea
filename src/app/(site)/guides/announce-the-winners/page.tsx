import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { guideMeta } from "../list";

export const metadata = guideMeta("announce-the-winners");

const NOTE = `How we counted
[NUMBER] readers voted between [DATE] and [DATE]. Each confirmed an email address and had one vote in each category.
We did not count [NUMBER] votes. Most were [REASON]. [NUMBER] of them were decided by our staff, the rest by fixed checks.
[NUMBER] of [NUMBER] first-place winners bought a bigger entry on the ballot, and [NUMBER] advertised with us this year. Neither adds votes.
We left out [CATEGORY], because fewer than 20 people voted in it.
Found a mistake? Write to [ADDRESS].`;

export default function Page() {
  return (
    <GuidePage slug="announce-the-winners" lead="You have one evening on which the whole town reads you. It is also the evening on which everyone looks for the mistake." next={{ title: "Winners, count and badges in one step", text: "Fairest publishes the winners page together with its count page, tells the businesses, and gives each winner a badge that links back to you.", href: "/sample/winners", label: "See a winners page" }}>
      <h2>Before you tell anyone</h2>
      <ol>
        <li><b>Finish the count first.</b> No more votes in, no more votes out. If you still change something afterwards, start again from here.</li>
        <li><b>Let a second person read the list</b> against the count, line by line. Not the person who made it.</li>
        <li><b>Check that each winner still exists.</b> Businesses close between June and October.</li>
        <li><b>Check the spelling with the winner</b>, not with the ballot. Readers write “Joes Pizza”.</li>
        <li><b>Look for ties.</b> Two names with the same number of votes both won.</li>
        <li><b>Look for thin categories.</b> Decide with one rule for all of them, not one by one.</li>
      </ol>

      <h2>Who hears it first?</h2>
      <p>Everybody at the same time is the cleanest. If you print, you will have to tell the winners earlier, because they need to send a picture. Then tell first, second and third place on the same day with the same words, and ask them to keep it until the date. Do not let your sales people call before that day. “You may want to book a page” is an announcement.</p>

      <h2>What to print next to the names</h2>
      <p>A short box saves you a hundred answers:</p>
      <CopyText label="Box for the winners’ issue" text={NOTE} />
      <p>Should you print the number of votes for each name? It shows that the count is real. It also shows a business that it won with 23 votes. If you say how many votes each category had, readers can judge the result and nobody is embarrassed. Decide it before you know the numbers.</p>

      <h2>On the day</h2>
      <ul>
        <li>Put the winners on one page that stays at the same address next year.</li>
        <li>Put it at the top of your newsletter. Voters who did not sign up for mail should not get any, so say on the ballot when the winners come out.</li>
        <li>Send each winner a picture to post and a badge for their website. Say what they may write: “Voted best bakery by readers of the Post, 2026”. Not “the best bakery in Ohio”.</li>
        <li>Stay at your desk for the comments. <Link href="/guides/only-advertisers-win">The first one will be about advertisers</Link>.</li>
      </ul>

      <h2>If something was wrong</h2>
      <p>It happens. In 2012 three dailies in Pennsylvania printed wrong winners. They <Out href="https://www.inquirer.com/philly/news/local/20120327_Newspapers_publish_apology_for_inaccurate_Readers__Choice_Awards.html">apologized on the front page</Out> and promised an outside firm for the next count.</p>
      <ol>
        <li>Take the page down only as long as it takes to correct it, and say that you are doing it.</li>
        <li>Call the business that did not win after all, before it reads about it.</li>
        <li>Publish what was wrong, how it happened, and what the right result is. Keep the old list in the text.</li>
        <li>Let the business that lost its place keep what you gave it. A plaque is cheaper than an enemy.</li>
      </ol>

      <h2>The week after</h2>
      <p>Write down what you will change next year while you still remember it. Note which categories were thin, which names were missing, and which businesses asked what it costs. Then set the date.</p>
    </GuidePage>
  );
}
