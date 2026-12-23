import type { Metadata } from "next";
import Link from "next/link";
import { Article, TryIt } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { GUIDES } from "../list";

const g = GUIDES[3];
export const metadata: Metadata = { title: g.title, description: "Check B2B leads in Excel or Google Sheets: duplicates, personal emails, exclusion lists, titles and a limit per company, with formulas to copy.", alternates: { canonical: `/guides/${g.slug}` } };

export default function Page() {
  return (
    <Article
      title={g.title}
      lead="For a small file a spreadsheet is enough. These steps work in Excel and Google Sheets. The formulas expect the email in column E, the title in column C, the company in column D and the first lead in row 2."
      updated="23 December 2026"
      end={<TryIt title="Skip the formulas" text="The free checker does all of this and shows the reason next to each lead. The file stays in your browser." href="/check" label="Check a file" />}
    >
      <h2>1. Keep the original</h2>
      <p>Work on a copy, and import the CSV with every column set to text. Opening it with a double click removes the zeros at the start of postcodes, turns long phone numbers into 4.42E+11, and can turn a size such as 1-10 into a date.</p>

      <h2>2. Make values comparable</h2>
      <p>Add a column F with the clean email and a column G with its domain.</p>
      <CopyText label="F2, clean email" text="=LOWER(TRIM(E2))" />
      <CopyText label="G2, domain" text={'=IFERROR(MID(F2,FIND("@",F2)+1,100),"")'} />

      <h2>3. Find missing values</h2>
      <p>Count the empty cells in the required columns, here A to E. Look for “n/a”, “-” and “none” with a filter as well, because they are not empty.</p>
      <CopyText label="Empty cells" text="=COUNTBLANK(A2:E2)" />

      <h2>4. Find duplicates</h2>
      <p>In this file, and against a sheet called Delivered with the clean emails of everything you sent for this client.</p>
      <CopyText label="Times in this file" text="=COUNTIF(F:F,F2)" />
      <CopyText label="Delivered before" text="=COUNTIF(Delivered!A:A,F2)>0" />

      <h2>5. Compare with the lists</h2>
      <p>Put personal mail domains, excluded domains and target accounts on their own sheets.</p>
      <CopyText label="Personal address" text="=COUNTIF(Personal!A:A,G2)>0" />
      <CopyText label="Excluded company" text="=COUNTIF(Excluded!A:A,G2)>0" />
      <CopyText label="On the target account list" text="=COUNTIF(Accounts!A:A,G2)>0" />

      <h2>6. Count leads per company</h2>
      <p>This numbers the leads of each company from the top. Filter for numbers above the limit. Add what you delivered earlier in the campaign.</p>
      <CopyText label="Number within the company" text="=COUNTIF(G$2:G2,G2)" />

      <h2>7. Read the titles</h2>
      <p>Put the accepted words on a sheet called Titles, in A2 to A30 without empty cells, and count how many appear.</p>
      <CopyText label="Accepted words in the title" text="=SUMPRODUCT(--ISNUMBER(SEARCH(Titles!$A$2:$A$30,C2)))" />
      <p>This is where formulas go wrong most. “CTO” is found inside “Dire<b>cto</b>r”, “Assistant to the CEO” counts as a CEO, and “VP” is not found in “Vice President”. Read the titles that match, not only the ones that do not.</p>

      <h2>What this does not cover</h2>
      <ul>
        <li>Company names that are written in several ways, when the lead has no company website</li>
        <li>Size ranges that only partly fit the spec</li>
        <li>Country names in different languages and spellings</li>
        <li>Whether a mailbox exists. That takes a verification service</li>
      </ul>
      <p>
        After delivery, keep the refusals in the same workbook, with the reason and your answer. The <Link href="/guides/lead-rejection-reasons">guide to rejection reasons</Link> says which of them you can check.
      </p>
    </Article>
  );
}
