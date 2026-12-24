import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { DraftNotice, Operator } from "@/components/site/operator";
import { processors } from "@/server/processors";

export const metadata: Metadata = { title: "Data processing agreement", description: "The agreement under Art. 28 GDPR for the data of voters and businesses on your ballots.", alternates: { canonical: "/dpa" } };

export default function DpaPage() {
  return (
    <Article title="Data processing agreement" lead="For the data of people who vote on your ballots and of businesses that claim a page. It applies from the moment you create an account, so nothing has to be signed. If you need a signed copy, write to support.">
      <DraftNotice />
      <h2>1. Roles</h2>
      <Operator />
      <p>You, the publisher, are the controller of this data. We process it for you, under Art. 28 GDPR and the UK GDPR. Where a law in the United States or Canada uses other words, we are your service provider and do not sell or share the data.</p>
      <h2>2. What is processed</h2>
      <ul>
        <li><b>Purpose:</b> taking nominations and votes, checking that one person votes once, counting, answering voters who check their vote, and running the pages and orders of businesses</li>
        <li><b>People:</b> voters, and contacts at the nominated businesses</li>
        <li><b>Data:</b> as listed in the <Link href="/privacy#voters">privacy notice</Link>: email addresses, choices, coded marks of connection and device, country and state, times, newsletter consent, and what businesses enter</li>
        <li><b>Duration:</b> as long as your account exists. What could lead back to a voter is deleted 180 days after the winners, except addresses with newsletter consent, which stay until you erase them</li>
      </ul>
      <h2>3. Our duties</h2>
      <ul>
        <li>We process the data only on your instructions. What you do in the app counts as an instruction. If we think one breaks the law, we tell you.</li>
        <li>We show you why a vote looks odd, but not what it was for. This is part of the service you ordered and protects your voters.</li>
        <li>Everyone with access is bound to secrecy.</li>
        <li>We protect the data as described on the <Link href="/security">security page</Link>. We may improve these measures, but not weaken them.</li>
        <li>We help you answer requests from voters. You can erase one voter by address in the app.</li>
        <li>If we learn of a breach that affects your data, we tell you without undue delay, and within 48 hours at the latest, with what we know.</li>
        <li>We help with impact assessments and questions from authorities as far as they concern the service.</li>
      </ul>
      <h2>4. Other processors</h2>
      <p>You agree to the companies below. We announce a new one by email at least 14 days before it handles your data. If you object for a good reason, you can end the agreement and get back the unused part of your payment. We have contracts with the same duties with each of them, and are responsible for what they do.</p>
      <ul>
        {processors().filter((p) => !p.name.startsWith("Paddle")).map((p) => <li key={p.name}><b>{p.name}:</b> {p.does.toLowerCase()}</li>)}
      </ul>
      <h2>5. Transfers to other countries</h2>
      <p>If data leaves the European Economic Area or the United Kingdom for a country without an adequacy decision, the EU standard contractual clauses apply, module two or three as fits your role, with the UK addendum where needed.</p>
      <h2>6. Checks</h2>
      <p>We answer your questions about these measures in writing. If that is not enough, you can have them checked by an independent auditor once a year, with 30 days’ notice and at your own cost.</p>
      <h2>7. At the end</h2>
      <p>You can download your data at any time. When you delete the account, the data is deleted from the running system at once. It disappears from backups when they expire, within 35 days at most.</p>
      <p className="text-sm text-muted">Version of December 24, 2026</p>
    </Article>
  );
}
