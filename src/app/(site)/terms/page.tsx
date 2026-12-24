import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { DraftNotice, Operator, operatorName } from "@/components/site/operator";
import { PLANS, REFUND_DAYS } from "@/lib/plans";
import { num } from "@/lib/words";

export const metadata: Metadata = { title: "Terms of service", description: "The agreement for using Fairest.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <Article title="Terms of service" lead="The agreement between you and us for using Fairest.">
      <DraftNotice />
      <h2>1. The parties</h2>
      <Operator />
      <p>These terms apply between {operatorName()} (“we”) and the business or organization that opens an account (“you”, the publisher). Fairest is not for consumers. Whoever creates an account confirms that they may do so for their organization. Voters and businesses do not sign these terms. They deal with you.</p>
      <h2>2. What the service does</h2>
      <p>Fairest runs opinion votes such as “best of our town”: it collects nominations and votes, checks them, counts them, and publishes the result with a record of the count. The checks compare votes with each other. They find many false votes and not all of them, and now and then they set aside an honest one. We describe their limits on <Link href="/how-the-count-works#misses">a public page</Link>. We do not certify that a result is free of false votes.</p>
      <h2>3. What you may not use it for</h2>
      <ul>
        <li>Elections and votes with legal effect: public office, unions, company boards, membership decisions</li>
        <li>Votes in which voters can win something, pay to vote, or bet</li>
        <li>Votes on private persons who did not agree, or that mock people or put them down</li>
        <li>Unlawful content, or names and pictures you have no right to use</li>
        <li>Getting around the checks, the sealed standings or the record, or telling the public something about the count that the count page does not say</li>
      </ul>
      <p>If a ballot breaks these rules or puts others at risk, we can take it off the web. Unless there is an emergency, we write to you first.</p>
      <h2>4. Your duties as the publisher</h2>
      <p>The vote is yours. You choose the categories, approve the names, set the rules, answer voters and businesses, and decide on doubtful votes. You mark paid entries as our pages do, and sell nothing that changes the count. You answer for what you publish. If a business or a person asks not to be listed, you look at it without delay.</p>
      <h2>5. The count stays public</h2>
      <p>Once voting has opened, the rules cannot change. Once the winners are out, the count page and its record stay online as they are, also after you cancel. If you delete your account, they are removed, and the address then says that the publisher removed them, and when.</p>
      <h2>6. Selling to businesses</h2>
      <p>If you sell entries or sponsorships through Fairest, the contract is between you and the business. The money goes to you directly and never through us. You issue the invoice, pay the taxes and handle refunds.</p>
      <h2>7. Your data</h2>
      <p>Voters’ addresses and everything else you collect stay yours. You give us the right to process them only to run the service for you. The <Link href="/dpa">data processing agreement</Link> is part of these terms. To send a newsletter to voters, you need the consent that they gave on the ballot, and you follow the law on commercial email where they live.</p>
      <h2>8. Plans and payment</h2>
      <p>The Free plan has no time limit. It stops taking new voters at {num(PLANS.free.stop!)} a year. On the other plans votes go on past the limit, and to publish the winners you need the plan that covers the voters you had. Voters who are set aside do not count towards it. We may slow down or pause a vote that endangers the service for others.</p>
      <p>Paid plans renew every month or year until you cancel. You can cancel in the app at any time, and the plan then works until the end of the period you paid for. Within {REFUND_DAYS} days of your first payment you get it back in full, unless you have published winners or sold an entry on the plan by then.</p>
      <p>Paid plans are sold by Paddle.com, which is the seller on your invoice. Paddle’s own buyer terms apply to the payment. If we raise a price, you hear about it by email at least 30 days before it applies to your next renewal.</p>
      <h2>9. Availability</h2>
      <p>We work to keep the service running and your data intact, but we do not promise that it never stops. If an outage of ours falls into the last day of a vote, you can move the closing date. Download the lists that you need for print or for your books. If we change the service in a way that takes away something important you paid for, you can cancel and get back the unused part of your payment.</p>
      <h2>10. Liability</h2>
      <p>We are liable without limit for intent, gross negligence, and injury to life, body or health, and where the law does not allow a limit. Otherwise our liability for all claims in a year is limited to what you paid us in the 12 months before the damage, or 100 US dollars if that is more. We are not liable for lost profit, for false votes that the checks did not find, or for quarrels about who won.</p>
      <h2>11. Ending the agreement</h2>
      <p>You can delete your account at any time. We can end the agreement with 30 days’ notice, or at once if you seriously break these terms. When it ends, you can download your data until the account is deleted.</p>
      <h2>12. Changes and law</h2>
      <p>If we change these terms, we write to you at least 30 days before. If you do not agree, you can end the agreement before the change applies. The law of the country where the operator named above has its seat applies, and the courts there are responsible, unless mandatory law says otherwise.</p>
      <p className="text-sm text-muted">Version of December 24, 2026</p>
    </Article>
  );
}
