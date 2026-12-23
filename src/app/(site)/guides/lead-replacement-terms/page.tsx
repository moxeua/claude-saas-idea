import type { Metadata } from "next";
import Link from "next/link";
import { Article, Out, TryIt } from "@/components/site/article";
import { Scroll } from "@/components/ui";
import { GUIDES } from "../list";

const g = GUIDES[1];
export const metadata: Metadata = { title: g.title, description: "Review periods, valid reasons and replacement rules in the published terms of five B2B lead sellers, side by side, with links.", alternates: { canonical: `/guides/${g.slug}` } };

export default function Page() {
  return (
    <Article
      title={g.title}
      lead="If you sell leads, your agreement decides what a refusal costs you. These are the rules five sellers publish, in short form. Read the originals before you copy anything."
      updated="23 December 2026"
      end={<TryIt title="Keep the count while the campaign runs" text="Set the review period from your agreement. Passmuster closes it on time and counts what you still owe." href="/signup" label="Start free" />}
    >
      <Scroll label="Replacement terms compared">
        <table className="min-w-2xl">
          <thead>
            <tr>
              <th>Company</th>
              <th>Time to refuse</th>
              <th>Valid reasons</th>
              <th>What happens then</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row"><Out href="https://www.accessintel.com/terms-conditions-media/">Access Intelligence</Out></th>
              <td>5 business days, then the leads count as accepted</td>
              <td>Itemised, and tied to the order: a duplicate within 60 days, invalid contact data, outside the audience. Not preference or readiness to buy</td>
              <td>Accepted leads are billed at the price per lead in the order</td>
            </tr>
            <tr>
              <th scope="row"><Out href="https://www.theleadgenesis.com/legal/terms-of-service">LeadGenesis</Out></th>
              <td>30 days</td>
              <td>Duplicate, over the limit per account, on the exclusion list, invalid contact information, outside the targeting</td>
              <td>Replaced within 30 days</td>
            </tr>
            <tr>
              <th scope="row"><Out href="https://s2wmedia.com/terms-of-service">S2W Media</Out></th>
              <td>30 days</td>
              <td>The same five, in nearly the same words</td>
              <td>Replaced within 30 days</td>
            </tr>
            <tr>
              <th scope="row"><Out href="https://flairlytics.com/services/content-syndication/">Flairlytics</Out></th>
              <td>Not stated on the page</td>
              <td>The lead does not match the signed spec</td>
              <td>Replaced free within 10 business days</td>
            </tr>
            <tr>
              <th scope="row"><Out href="https://vivinsales.ca/insights/what-happens-to-rejected-b2b-leads/">Vivin</Out></th>
              <td>5 business days</td>
              <td>Fit, contact data, duplicate, excluded company, missing evidence</td>
              <td>Only accepted leads are charged</td>
            </tr>
          </tbody>
        </table>
      </Scroll>

      <h2>Five things to settle in writing</h2>
      <ol>
        <li>
          <b>The spec.</b> Every reason for a refusal has to refer to something that was agreed. A <Link href="/guides/campaign-spec-template">written spec</Link> with levels, sizes, countries and a limit per company is what you will both point to.
        </li>
        <li>
          <b>The review period, and what happens after it.</b> Say if days are business days. Say that leads not refused by the end count as accepted. Without that sentence, an unanswered delivery stays open.
        </li>
        <li>
          <b>The form of a refusal.</b> One line per lead with a reason. “About twenty were not great” cannot be replaced or answered.
        </li>
        <li>
          <b>Replacement or credit.</b> A replacement costs you what it costs to produce another lead. A credit costs you the price. Many agreements replace first and credit what cannot be replaced.
        </li>
        <li>
          <b>Duplicates.</b> Of what, and for how long: this campaign, all campaigns for the client, or their whole CRM. The last one only works if they give you the list.
        </li>
      </ol>

      <h2>Wording to adapt</h2>
      <blockquote className="border-l-4 border-canary bg-sheet px-5 py-4">
        Client may refuse a lead within five (5) business days after delivery by naming the lead and the specification it does not meet. Valid reasons are: the lead is a duplicate of a lead delivered in this campaign, exceeds the agreed number of leads per company, belongs to a company on the exclusion list Client provided before delivery, has contact information that is not valid, or falls outside the targeting in the order. Leads not refused within this period are accepted. Provider replaces validly refused leads within thirty (30) days.
      </blockquote>
      <p className="text-sm text-muted">This is an example, not legal advice. Have a lawyer check your agreement.</p>
    </Article>
  );
}
