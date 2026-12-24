import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Security", description: "How Fairest protects voters’ addresses and the secrecy of the vote: encryption, separation of publishers, deletion, access, and what we do not have yet.", alternates: { canonical: "/security" } };

export default function SecurityPage() {
  const { SUPPORT_EMAIL } = env();
  return (
    <Article title="How votes and voters are protected" lead="Thousands of people give a ballot their email address and an opinion about their neighbors. This page says what we do with that, and what we do not do yet.">
      <h2>The secrecy of the vote</h2>
      <ul>
        <li>No page and no download shows how a certain person voted. Not to the publisher, and not in our own admin pages.</li>
        <li>Staff who decide on a doubtful vote see why it looks odd. They do not see which name it helped.</li>
        <li>Nobody sees standings before the count is finished. The server does not hand them out, so there is nothing to find in the browser either. Whoever runs the database, and that is us, could still add them up. <Link href="/about">Who we are</Link></li>
        <li>The receipt shows a voter their own choices. Whoever has the receipt can see them, so we ask voters to keep it to themselves.</li>
      </ul>

      <h2>Addresses</h2>
      <ul>
        <li>Email addresses are encrypted before they are written to the database, with AES-256-GCM and a separate key for each publisher.</li>
        <li>Those keys are encrypted with a main key that is kept outside the database. Someone who only has a copy of the database cannot read the addresses.</li>
        <li>Internet addresses are never stored. We keep a keyed one-way code, to compare votes on the same ballot.</li>
        <li>180 days after the winners, addresses, codes and places are deleted. The numbers stay.</li>
      </ul>

      <h2>The record</h2>
      <p>Changes by staff are written to a record that the database refuses to change. Each line carries a mark made from the line before it, and voters’ receipts carry the newest mark. If a line were altered later, the marks would no longer fit, and the count page would say so.</p>

      <h2>Separation between publishers</h2>
      <p>The database itself limits each request to one publisher, with row level security. If a query in our code forgets to filter, it returns nothing instead of another publisher’s voters. An automated test checks this on every change.</p>

      <h2>Access</h2>
      <ul>
        <li>Connections use HTTPS. Passwords are stored as scrypt hashes. Changing a password signs out all other devices.</li>
        <li>Owners, editors and sellers have different rights. Sellers see businesses and orders, not voters.</li>
        <li>Repeated wrong passwords and codes are slowed down, and so are floods of votes.</li>
        <li>Only the ballot itself can be shown inside another website, because publishers put it into theirs. All other pages refuse to be framed.</li>
      </ul>

      <h2>What we do not have yet</h2>
      <ul>
        <li>A SOC 2 report or an ISO 27001 certificate</li>
        <li>Two-step sign-in and single sign-on</li>
        <li>An independent penetration test</li>
      </ul>
      <p>If you need one of these, <Link href="/support">tell us</Link>. It decides what we do first.</p>

      <h2>Report a problem</h2>
      <p>
        If you find a weakness, write to us {SUPPORT_EMAIL ? <>at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></> : <>through the <Link href="/support">support page</Link></>} with the steps to repeat it. Please use your own test ballot, do not touch a real vote, and give us time to fix it before you publish.
      </p>
      <p>More: <Link href="/privacy">privacy notice</Link>, <Link href="/dpa">data processing agreement</Link>, <Link href="/how-the-count-works">how the count works</Link>.</p>
    </Article>
  );
}
