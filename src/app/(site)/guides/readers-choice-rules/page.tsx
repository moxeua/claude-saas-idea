import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { guideMeta } from "../list";

export const metadata = guideMeta("readers-choice-rules");

export default function Page() {
  return (
    <GuidePage slug="readers-choice-rules" lead="Good rules are short, and they were there before the quarrel. These nine questions cover nearly everything readers and businesses complain about." next={{ title: "Answer them once, get the text", text: "The rules writer asks these questions and writes the rules in plain words. Copy them, or print them.", href: "/tools/rules", label: "Write the rules" }}>
      <h2>1. Who runs it, and who answers?</h2>
      <p>A name and an address where complaints go. Not a form without a person behind it.</p>

      <h2>2. Who can win?</h2>
      <p>Say what area counts, and whether “in the area” means that the business sits there or that it serves people there. Say it for chains too. And decide about your own people: if the paper’s photographer can win “Best Photographer”, write that you will say so next to the name.</p>

      <h2>3. Does anyone have to pay?</h2>
      <p>Write the sentence even if it seems obvious: <i>“Nobody has to pay, advertise or sign up to be nominated or to win.”</i> It is the one readers look for.</p>

      <h2>4. How do names get on the ballot?</h2>
      <p>By number of nominations, or by your choice? Both are fine. What annoys people is learning afterwards that it was the second. Some papers also set a floor: Summit Daily <Out href="https://www.summitdaily.com/about-us/about-the-best-of-summit-contest/">takes out categories with fewer than five nominees</Out> before voting starts.</p>

      <h2>5. How often can one person vote?</h2>
      <p>Once, or once a day. Once a day brings readers back and rewards whoever nags the most. Once is easier to defend. Either way, say what “one person” means to you: one email address, one phone, one household?</p>

      <h2>6. Which votes do not count?</h2>
      <p>Name them: votes by a program, bought votes, throwaway addresses, one person under several names. Say who decides. And say that you will publish how many there were, because then you will have to.</p>

      <h2>7. What are businesses allowed to do?</h2>
      <p><i>“Asking customers, friends and neighbors to vote is welcome. Voting for them is not.”</i> Add that discounts and gifts for a vote are out. Many businesses do not know that this is a problem until somebody posts a photo of the sign.</p>

      <h2>8. What can money buy?</h2>
      <p>List everything you sell around the vote, and what it does not do. A larger entry is seen better. It adds no votes and does not change the order. If you mark paid entries, say how the mark looks.</p>

      <h2>9. What happens with a tie, or with twelve votes?</h2>
      <p>Two names with the same number of votes share the place. And reserve the right to leave out a category with very few votes. It saves you from printing a winner with four friends.</p>

      <h2>One thing to leave out</h2>
      <p>A prize draw for voters looks like an easy way to get more of them. In many places it turns your vote into a sweepstake, with duties about odds, entry without purchase, and who may take part. We left it out of our rules on purpose. If you want one, talk to a lawyer first. And none of this page is legal advice.</p>

      <h2>When you have to change them</h2>
      <p>Do it in public, on the same page, with the date and the reason. After voting has opened, change only what makes the vote longer or fairer for everyone, such as the closing date after an outage. <Link href="/how-the-count-works">Fairest locks the rules</Link> when voting opens, and the closing date can only move later.</p>
    </GuidePage>
  );
}
