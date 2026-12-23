import type { Metadata } from "next";
import Link from "next/link";
import { Article, Out, TryIt } from "@/components/site/article";
import { Scroll } from "@/components/ui";
import { GUIDES } from "../list";

const g = GUIDES[0];
export const metadata: Metadata = { title: g.title, description: g.about, alternates: { canonical: `/guides/${g.slug}` } };

const ROWS: [string, string, string][] = [
  ["Wrong title, level or department", "Yes, except for unclear titles", "Compare each title with the level and department the client asked for. Put titles such as “Lead” or “Specialist” aside and ask, before you deliver."],
  ["Outside the target country, size or industry", "Yes, if the column is filled", "Compare with the spec. Look for size ranges that only partly fit, such as 101 to 500 when the client wants 200 or more."],
  ["Not on the target account list", "Yes", "Match on the website domain first, then on the company name. “Acme Inc.” and “ACME” are the same company."],
  ["Too many from one company", "Yes, with your past deliveries", "Count across all deliveries of the campaign, not only in this file."],
  ["Duplicate", "Yes, with your past deliveries", "Compare the email without spaces and capitals, and also name plus company."],
  ["On the exclusion list", "Yes, if the client gave you the list", "Compare by email, by domain and by company name."],
  ["Personal or shared email address", "Yes", "Look for gmail.com and similar domains, and for addresses such as info@ or sales@."],
  ["Missing information", "Yes", "Check the fields the client requires, and look for “n/a”, “-” and “none” as well as empty cells."],
  ["Email bounced", "No", "Only a verification service or a sent message can show it."],
  ["Phone not in service", "No", "A file shows a number with too few digits or the wrong country. It cannot show that nobody answers."],
  ["Person has left the company", "No", "Older leads carry more of this risk. Deliver soon after capture."],
  ["Already in the client's CRM", "Only if they share the list", "Ask for a list of customers and open contacts before you start."],
  ["Not interested", "No", "This is usually not a valid reason. Check your agreement."],
];

export default function Page() {
  return (
    <Article
      title={g.title}
      lead="Most reasons in lead sellers' agreements can be checked before delivery, with nothing but the file, the spec and your past deliveries. A few cannot. It helps to know which is which before you agree to replace a lead."
      updated="23 December 2026"
      end={<TryIt title="Which of your refusals could you have caught?" text="Upload a past delivery and the client's rejection report. The comparison runs in your browser." href="/backtest" label="Test a past delivery" />}
    >
      <Scroll label="Reasons for refusing a lead">
        <table className="min-w-2xl">
          <thead>
            <tr>
              <th>Reason</th>
              <th>Can the file show it?</th>
              <th>What to do before delivery</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([reason, visible, act]) => (
              <tr key={reason}>
                <th scope="row">{reason}</th>
                <td>{visible}</td>
                <td>{act}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>

      <h2>What agreements accept as a reason</h2>
      <p>
        Two lead sellers with nearly the same terms, <Out href="https://www.theleadgenesis.com/legal/terms-of-service">LeadGenesis</Out> and <Out href="https://s2wmedia.com/terms-of-service">S2W Media</Out>, list five grounds: a duplicate, more leads than the limit per account, a company on the exclusion list, invalid contact information, and a lead outside the targeting. <Out href="https://www.accessintel.com/terms-conditions-media/">Access Intelligence</Out> asks for itemised reasons that refer to the order, and says that preference is not one. The <Link href="/guides/lead-replacement-terms">comparison of replacement terms</Link> has the details.
      </p>

      <h2>When the reason does not hold</h2>
      <p>Compare the refusal with the lead as you delivered it. Three cases come up:</p>
      <ul>
        <li>
          <b>The file backs the client.</b> Agree, replace the lead, and find out why it got through.
        </li>
        <li>
          <b>The lead meets the spec.</b> Answer with the value and the rule: “The title is Director of IT Operations. The order asks for Director and above in IT.”
        </li>
        <li>
          <b>The file cannot settle it.</b> Ask for proof, such as the bounce message.
        </li>
      </ul>
      <p>Keep the count while the campaign runs. At the end of the month it is hard to remember which refusal you accepted and which replacement has been sent.</p>

      <h2>How common are refusals?</h2>
      <p>
        We found no independent figure. Integrate, which sells software to both sides, <Out href="https://www.integrate.com/pages/integrate-for-publishers/">says 20 to 25%</Out> of content syndication leads are rejected after delivery, without saying how it counted. Your own rate, for each client, is worth more than an average.
      </p>
    </Article>
  );
}
