import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Security", description: "How Passmuster stores and protects lead data: encryption per workspace, database rules, deletion, access, and what we do not have yet.", alternates: { canonical: "/security" } };

export default function SecurityPage() {
  const { SUPPORT_EMAIL } = env();
  return (
    <Article title="How your lead data is protected" lead="Lead files hold names, email addresses and phone numbers of real people. This page says what we do with them, and what we do not do yet.">
      <h2>What we store, and for how long</h2>
      <ul>
        <li>The free tools read your file in the browser. The file is not sent to us.</li>
        <li>In your account, lead details are kept for 90 days after a check. You can set between 7 and 365 days. After that, names, addresses, phone numbers and answers are removed.</li>
        <li>What stays are counts, results, reasons, and one-way codes that let us find a duplicate without knowing the address.</li>
        <li>You can erase one person, a file, a client or the whole workspace at any time, in the app.</li>
      </ul>

      <h2>Encryption</h2>
      <ul>
        <li>Connections to the app use HTTPS.</li>
        <li>Lead details, lists and client links are encrypted before they are written to the database, with AES-256-GCM and a separate key for each workspace.</li>
        <li>Those keys are encrypted with a main key that is kept outside the database. Someone who only has a copy of the database cannot read the leads.</li>
      </ul>

      <h2>Separation between customers</h2>
      <p>The database itself limits each request to one workspace, with row level security. If a query in our code forgets to filter, it returns nothing instead of another customer&apos;s leads. An automated test checks this on every change.</p>

      <h2>Access</h2>
      <ul>
        <li>Passwords are stored as scrypt hashes. Changing a password signs out all other devices.</li>
        <li>Members, admins and owners have different rights. Important changes are listed in the history of the workspace.</li>
        <li>A client link contains a random secret of 256 bits. You can add a passcode, and switch the link off at any time.</li>
        <li>Our admin pages show accounts, plans and counts. They cannot show leads.</li>
        <li>Repeated wrong passwords and passcodes are slowed down.</li>
      </ul>

      <h2>What we do not do</h2>
      <ul>
        <li>We do not sell, share or compare lead data between customers.</li>
        <li>We do not send leads to an AI model or to a data provider.</li>
        <li>We do not contact your leads.</li>
      </ul>

      <h2>What we do not have yet</h2>
      <ul>
        <li>A SOC 2 report or an ISO 27001 certificate</li>
        <li>Two-step sign-in and single sign-on</li>
        <li>An independent penetration test</li>
      </ul>
      <p>If your client asks for one of these, <Link href="/support">tell us</Link>. It decides what we do first.</p>

      <h2>Report a problem</h2>
      <p>
        If you find a weakness, write to us {SUPPORT_EMAIL ? <>at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></> : <>through the <Link href="/support">support page</Link></>} with the steps to repeat it. Please use your own test account, do not open other people&apos;s data, and give us time to fix it before you publish.
      </p>
      <p>
        More: <Link href="/privacy">privacy notice</Link>, <Link href="/dpa">data processing agreement</Link>.
      </p>
    </Article>
  );
}
