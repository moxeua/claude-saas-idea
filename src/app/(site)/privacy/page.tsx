import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { DraftNotice, Operator, operatorName } from "@/components/site/operator";
import { Scroll } from "@/components/ui";
import { processors } from "@/server/processors";

export const metadata: Metadata = { title: "Privacy notice", description: "What Fairest stores about voters, businesses and publishers, why, for how long, and your rights.", alternates: { canonical: "/privacy" } };

function Kept({ label, rows }: { label: string; rows: [string, string, string][] }) {
  return (
    <Scroll label={label}>
      <table className="min-w-xl">
        <thead><tr><th>Data</th><th>Why</th><th>How long</th></tr></thead>
        <tbody>{rows.map(([data, why, long]) => <tr key={data}><td>{data}</td><td>{why}</td><td>{long}</td></tr>)}</tbody>
      </table>
    </Scroll>
  );
}

export default function PrivacyPage() {
  return (
    <Article title="Privacy notice" lead={<>What we store, why, and for how long. Did you just vote? Go to <a className="link" href="#voters">the part about voters</a>.</>}>
      <DraftNotice />
      <h2>Who is responsible</h2>
      <Operator />
      <p>For votes, nominations and business pages, the publisher who runs the ballot decides. Its name is at the top of the ballot. We store and count the votes for it, under a <Link href="/dpa">data processing agreement</Link>. For publishers’ accounts and visits to this website, {operatorName()} decides.</p>

      <h2 id="voters" className="scroll-mt-6">When you vote or nominate</h2>
      <p>You need no account. To make sure that one person has one ballot, we store this:</p>
      <Kept label="Data about voters" rows={[
        ["Your email address, encrypted, and a one-way code of it", "To send you the code, to stop a second ballot, and to ask you, once, after voting closes, whether you voted", "Until 180 days after the winners"],
        ["Your choices, with the day", "To count them", "Without a time limit. After 180 days nothing leads from them to you"],
        ["A one-way code of your internet address, with the country, the state and the time zone it belongs to", "To see many votes from one connection, or from far away", "Until 180 days after the winners"],
        ["A random number kept in your browser, and a one-way code made of screen size, language and similar settings", "To see many votes from one device", "Until 180 days after the winners"],
        ["The time zone of your device, and how long the page was open", "To find votes made by a program", "Until 180 days after the winners"],
        ["The kind of address you use, such as “seven letters at gmail.com”", "To find addresses made in series", "Until 180 days after the winners"],
      ]} />
      <p>If a ballot never gets its winners, the 180 days are 270 days after voting closed. A vote that you do not confirm is forgotten the next day.</p>
      <p><b>What the publisher sees:</b> that somebody voted, when, and why a vote looks odd. Not your address next to your choices, and not which name an odd vote helped. If you tick the box for the newsletter, the publisher gets your address for that, until you tell the publisher to stop.</p>
      <p><b>What everybody sees:</b> numbers. If a category has fewer than 20 votes, we print none.</p>
      <p><b>Mail:</b> the code, and at most one question whether you voted. We send voters nothing else and never pass on addresses.</p>
      <p><b>Your rights:</b> write to the publisher, who can erase your address in the app. Your anonymous vote stays in the count. If you write to us, we pass it on. The legal basis is the interest of the publisher and its readers in a fair vote, and your consent for a newsletter (Art. 6(1)(f) and (a) GDPR).</p>

      <h2>When you claim the page of your business</h2>
      <p>We store your name, your email address, and what you put on the page: a text, a link, a picture, your orders. The publisher sees all of it. The page is public. It is kept as long as the ballot is online. A claim that you do not confirm is deleted after 14 days. We count how often your entry was opened and clicked, without knowing by whom.</p>
      <p>To sell entries, a publisher can keep a list of the businesses on its ballot, with a phone number and a note it typed itself, and can store the names of businesses that advertise with it. Other publishers never see either. They are deleted with the ballot.</p>
      <p>Sometimes we prepare a ballot for a paper, from winners the paper has published. It holds names of businesses and nothing about people. Only somebody with the link can open it, they can delete it there, and it goes by itself after 60 days.</p>

      <h2>When you visit this website</h2>
      <p>We count page views without cookies. For the count we turn your internet address, your browser’s name and the date into a code that cannot be turned back. It changes every day, so it cannot follow you from one day to the next. The free tools work in your browser. We learn that a tool was used and a rough size, never what is in the file.</p>

      <h2>When you have an account</h2>
      <Kept label="Data in your account" rows={[
        ["Name, email, password (as a hash)", "To sign you in and send necessary emails (contract)", "Until you delete the account"],
        ["Sign-ins with the browser’s name", "To keep you signed in and protect the account (contract, security)", "30 days after the sign-in"],
        ["What you and your colleagues changed", "So that you can see who changed what, and for the public record of a ballot, which names roles and not people (contract)", "Until the account is deleted"],
        ["What was done in the product, such as “ballot created”, without contents", "To see where people get stuck (our interest in improving the product)", "400 days"],
        ["Emails we sent you: address, subject, time. The text for two days", "To find problems with delivery (security)", "400 days"],
        ["Support messages", "To answer you (contract)", "One year after the matter is closed"],
        ["Codes made from internet addresses", "To slow down repeated attempts (security)", "2 days"],
      ]} />
      <p>Tips for getting started are sent at most once each. You can switch them off in your account or with the link in the email.</p>

      <h2>Cookies and storage in your browser</h2>
      <p>Only what is needed. Publishers get a cookie that keeps them signed in, and one that tells the sign-in page that this browser was here before, so that strangers cannot lock them out. Voters get a cookie that brings back their ballot, for 120 days, and the random number from the table above. Choices that you have not sent yet stay in your browser. So does what you prepare in a free tool, for a week. There are no advertising or tracking cookies, so there is no banner to click away.</p>

      <h2>Who else handles data</h2>
      <Scroll label="Companies that process data for us">
        <table className="min-w-xl">
          <thead><tr><th>Company</th><th>What it does</th><th>Which data</th></tr></thead>
          <tbody>{processors().map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.does}</td><td>{p.data}</td></tr>)}</tbody>
        </table>
      </Scroll>
      <p>If a company outside the European Economic Area handles data, it does so under an adequacy decision or the EU’s standard contractual clauses. We do not sell data, and we do not compare voters of different publishers.</p>

      <h2>Your rights</h2>
      <p>You can ask for a copy of your data, have it corrected or deleted, object to its use, and take it elsewhere. Publishers can do most of it in the app. For the rest, <Link href="/support">write to us</Link>. You can also complain to the data protection authority where you live.</p>
      <h2>Changes</h2>
      <p>If this notice changes in a way that matters to you, account holders get an email before it applies.</p>
      <p className="text-sm text-muted">Version of December 24, 2026</p>
    </Article>
  );
}
