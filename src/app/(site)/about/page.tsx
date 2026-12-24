import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { DraftNotice, Operator } from "@/components/site/operator";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Who runs Fairest", description: "One person, a new product, and no paper that has used it yet. What that means for your vote, and what happens to it if we stop.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  const { LEGAL_NAME } = env();
  return (
    <Article title="Who runs this" lead="You would hand us the vote your town argues about. So you should know with whom you are dealing.">
      <DraftNotice />
      <h2>New, and small</h2>
      <p>Fairest is new. No paper has run a vote on it yet. One person{LEGAL_NAME ? `, ${LEGAL_NAME},` : ""} owns it and answers the mail. There is no sales team that calls you, and nobody has paid us to say anything about their winners.</p>
      <p>The numbers and the sample town on this website come from the same program that would count your vote. Where a number is a guess, the page says so.</p>

      <h2>Why it exists</h2>
      <p>Local papers ask their readers for the best bakery in town, and then get told that <Link href="/guides/only-advertisers-win">only advertisers win</Link>. Most of them can only answer with a promise. We think they should be able to answer with the count.</p>

      <h2>How we earn money</h2>
      <p>With the <Link href="/pricing">plans</Link>, and with nothing else. We take no share of what you sell. We do not sell addresses, show ads or write to your voters for ourselves.</p>

      <h2>What we could do, and you would not see</h2>
      <p>We run the machine that counts. Somebody with access to it could add up votes early, or invent voters, and no page would show it. What anybody can check is their own vote and the marks of the record. You can also download all votes, added up by name, result and reason, and see whether the sums fit the page. <Link href="/how-the-count-works">How the count works</Link></p>

      <h2>If we stop, or fall ill</h2>
      <ul>
        <li>A running vote opens and closes by the calendar. Nobody here has to press a button for it.</li>
        <li>Everything is yours to download at any time: names, votes added up, newsletter readers, orders, winners, and the public record.</li>
        <li>If we end the service, you hear about it at least 30 days before, as the <Link href="/terms">terms</Link> say.</li>
      </ul>
      <p>What we cannot offer is a second person who takes over the same evening. If your vote cannot live with that, take a bigger company. We <Link href="/compare">compared some</Link>.</p>

      <h2>Reach us</h2>
      <Operator />
      <p>Or use the <Link href="/support">support page</Link>. You get an answer from the person who can change the thing.</p>
    </Article>
  );
}
