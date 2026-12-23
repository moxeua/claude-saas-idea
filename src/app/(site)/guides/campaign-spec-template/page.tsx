import type { Metadata } from "next";
import Link from "next/link";
import { Article, TryIt } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { GUIDES } from "../list";

const g = GUIDES[2];
export const metadata: Metadata = { title: g.title, description: "A lead spec to copy: job levels, titles, countries, company size, account lists, limit per company, required fields and review terms.", alternates: { canonical: `/guides/${g.slug}` } };

const TEMPLATE = `CAMPAIGN SPEC

Client:
Campaign and asset:
Leads ordered:
Price per lead:
First and last delivery:

WHO
Job levels:              e.g. Manager, Director, VP, C-level
Departments:             e.g. IT, Security
Titles always accepted:
Titles never accepted:   e.g. Student, Consultant, Intern
Unclear titles:          e.g. ask before delivery

WHERE
Countries:
States or regions:
Countries never accepted:

COMPANY
Employees:               from ___ to ___
Industries:
Industries never accepted:
Target account list:     yes / no, match by domain
Leads per company:       at most ___ in the whole campaign

CONTACT DATA
Required fields:         e.g. first name, last name, work email, phone, title, company, country
Personal email domains:  accepted / not accepted
Shared inboxes (info@):  accepted / not accepted
Qualification questions and accepted answers:
Consent text and date:   required / not required

NOT TO DELIVER
Customers:               list attached yes / no
Competitors:             list attached yes / no
Opt-outs:                list attached yes / no
Same person again:       never / after ___ days
Oldest lead accepted:    ___ days

TERMS
Time to refuse a lead:   ___ business days after delivery
After that:              leads count as accepted yes / no
Valid reasons:           only the points above
Refused leads are:       replaced within ___ days / credited
File format and column order:
Delivered to:`;

export default function Page() {
  return (
    <Article
      title={g.title}
      lead="Most arguments about leads start with something nobody wrote down. Settle these points before the first delivery."
      updated="23 December 2026"
      end={<TryIt title="Use the spec to check a file" text="Fill in the same points in the free checker, and see which leads meet them. No account." href="/check" label="Check a file" />}
    >
      <CopyText label="Spec template" text={TEMPLATE} />

      <h2>The points that cause trouble</h2>
      <h3>“Director and above”</h3>
      <p>
        Is a Head of IT above a Director? Is a Vice President at a bank, where the title is common, a decision maker? Name the levels, and list titles that count either way. The <Link href="/tools/job-title-level">job title tool</Link> shows how a list of titles would be read.
      </p>
      <h3>Company size</h3>
      <p>Forms and data providers use different ranges. If the client wants 200 employees or more, and your form offers “101 to 500”, the answer does not tell you if the lead fits. Change the form, or agree that such leads are accepted.</p>
      <h3>Leads per company</h3>
      <p>Say if the limit counts for one delivery or for the whole campaign, and if subsidiaries count as one company.</p>
      <h3>Exclusion lists</h3>
      <p>A client can only refuse a customer as “already known” if you had the list. Ask for it with domains, not only company names, and ask how often it is updated.</p>
      <h3>The end of the review period</h3>
      <p>
        Without a sentence about what happens after it, a client who does not answer leaves you with leads that are neither accepted nor refused. See <Link href="/guides/lead-replacement-terms">how five sellers handle it</Link>.
      </p>
    </Article>
  );
}
