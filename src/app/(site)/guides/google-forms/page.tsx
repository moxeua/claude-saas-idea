import Link from "next/link";
import { GuidePage, Out } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { guideMeta } from "../list";

export const metadata = guideMeta("google-forms");

export default function Page() {
  return (
    <GuidePage slug="google-forms" lead="Several papers run their yearly vote on a Google Form. It costs nothing and it works, up to a point. This is how to get the most out of it, and where the point is." next={{ title: "Already have the answers?", text: "Download them as CSV and open the file here. You see repeated mailboxes, throwaway addresses and sudden rises. The file stays on your computer.", href: "/tools/check-a-ballot", label: "Check the answers" }}>
      <h2>Two settings, and what each one costs</h2>
      <h3>Limit to 1 response</h3>
      <p>In the settings of the form, under Responses. It keeps one Google account to one ballot. The price: <Out href="https://www.jotform.com/google-forms/google-forms-allow-responses-without-sign-in/">everyone has to sign in to Google first</Out>. Readers with another mail provider have to make an account or give up, and on a phone some of those with an account give up too. And one person can have several accounts.</p>
      <h3>Collect email addresses</h3>
      <p>Google offers <Out href="https://support.google.com/docs/answer/139706?hl=en-en">two kinds</Out>. “Verified” takes the address of the signed-in Google account, so it is real. “Responder input” lets people type an address, and nothing checks that it exists. Anyone can type fifty of them.</p>
      <p>So you choose between real addresses with fewer voters, and more voters with addresses that may be invented.</p>

      <h2>If you go without sign-in</h2>
      <ol>
        <li>Collect addresses as “Responder input”, and say in the form that you will write to some voters. It stops nobody serious, but it puts off the bored.</li>
        <li>Use the kind of question where people choose one answer. With free text you spend a week joining spellings.</li>
        <li>Put the names in random order, if the question type allows it. The first name in a list gets votes for being first.</li>
        <li>Switch off the summary that shows results after sending. People vote differently when they see who is ahead, and businesses start counting.</li>
        <li>Set a date for closing, and close it yourself on that evening.</li>
      </ol>

      <h2>Clean the answers</h2>
      <p>Open the linked sheet. If the addresses are in column B, this formula turns each into its plain form. Gmail ignores dots and everything after a plus sign, so <b>jo.smith+3@gmail.com</b> and <b>josmith@gmail.com</b> are one mailbox:</p>
      <CopyText label="Plain form of an address, for row 2" text={'=IF(REGEXMATCH(LOWER(B2),"@(gmail|googlemail)\\.com$"),SUBSTITUTE(REGEXREPLACE(LOWER(B2),"(\\+[^@]*)?@.*$",""),".","")&"@gmail.com",REGEXREPLACE(LOWER(B2),"\\+[^@]*@","@"))'} />
      <p>Put it in column Z, drag it down, and count how often each one appears:</p>
      <CopyText label="How often this mailbox voted" text="=COUNTIF(Z:Z,Z2)" />
      <p>Keep the first ballot of each mailbox. Write down how many you took out.</p>

      <h2>What a form cannot tell you</h2>
      <ul>
        <li><b>Whether the address belongs to the voter.</b> Unless you use “Verified”, nobody was asked.</li>
        <li><b>Whether forty ballots came from one phone.</b> The sheet has no connection and no device in it.</li>
        <li><b>Whether a business rose overnight.</b> It has the times, so you can find out, but you have to look for every name in every category.</li>
        <li><b>Whether you changed something afterwards.</b> Anyone who can edit the sheet can change a vote. The version history shows it to you, not to your readers.</li>
      </ul>

      <h2>When it is good enough</h2>
      <p>A dozen categories, a few hundred voters, nothing for sale, and nobody who would buy a win. For a church fair or a school, do not pay for anything. When businesses start to print “Winner” on their windows, the question who counted, and how, becomes yours. <Link href="/compare">What you get for money</Link></p>
    </GuidePage>
  );
}
