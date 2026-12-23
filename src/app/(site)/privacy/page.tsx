import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { DraftNotice, Operator, operatorName } from "@/components/site/operator";
import { Scroll } from "@/components/ui";
import { processors } from "@/server/processors";

export const metadata: Metadata = { title: "Privacy notice", description: "What personal data Passmuster stores, why, for how long, and your rights.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <Article title="Privacy notice" lead="What we store about you, why, and for how long.">
      <DraftNotice />
      <h2>Who is responsible</h2>
      <Operator />
      <p>
        For your account and your visit, {operatorName()} decides how data is used. For the leads that customers upload, the customer decides, and we process them on the customer&apos;s instructions under the <Link href="/dpa">data processing agreement</Link>. If you are in someone&apos;s lead file and want to know more or be deleted, write to the company that contacted you. If you write to us, we pass it on to the customer, if we can tell who it is.
      </p>

      <h2>When you visit the website</h2>
      <p>We count page views without cookies. For the count we turn your IP address, your browser&apos;s name and the date into a code that cannot be turned back. It changes every day, so it cannot follow you from one day to the next. The free tools read files in your browser. We only learn that a tool was used and rounded counts, never what is in the file. Legal basis: our interest in knowing which pages are useful (Art. 6(1)(f) GDPR).</p>

      <h2>When you have an account</h2>
      <Scroll label="Data in your account">
        <table className="min-w-xl">
          <thead>
            <tr>
              <th>Data</th>
              <th>Why</th>
              <th>How long</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Name, email, password (as a hash)</td>
              <td>To sign you in and send necessary emails (contract)</td>
              <td>Until you delete the account</td>
            </tr>
            <tr>
              <td>Sign-ins with the browser&apos;s name</td>
              <td>To keep you signed in and protect the account (contract, security)</td>
              <td>30 days after the sign-in</td>
            </tr>
            <tr>
              <td>History of changes in the workspace, with your name</td>
              <td>So colleagues can see who changed what (contract)</td>
              <td>Until the workspace is deleted</td>
            </tr>
            <tr>
              <td>What was done in the product, such as “file checked”, without contents</td>
              <td>To see where people get stuck (our interest in improving the product)</td>
              <td>400 days</td>
            </tr>
            <tr>
              <td>Emails we sent you: address, subject, time</td>
              <td>To find problems with delivery (security)</td>
              <td>90 days</td>
            </tr>
            <tr>
              <td>Support messages</td>
              <td>To answer you (contract)</td>
              <td>One year after the matter is closed</td>
            </tr>
            <tr>
              <td>Codes made from IP addresses</td>
              <td>To slow down repeated attempts (security)</td>
              <td>2 days</td>
            </tr>
          </tbody>
        </table>
      </Scroll>
      <p>Tips for getting started are sent at most once. You can switch them off in your account or with the link in the email.</p>

      <h2>When you open a delivery from one of our customers</h2>
      <p>The sender sees when the page was first opened, how often, when the file was downloaded, the name you enter and your decisions. We store this for the sender.</p>

      <h2>Cookies</h2>
      <p>Only necessary ones: one to keep you signed in, and one that remembers for 12 hours that you entered a passcode. There are no advertising or tracking cookies, so there is no banner to click away. The free tools keep your spec in your browser&apos;s storage, so you can use it after signing up.</p>

      <h2>Who else handles data</h2>
      <Scroll label="Companies that process data for us">
        <table className="min-w-xl">
          <thead>
            <tr>
              <th>Company</th>
              <th>What it does</th>
              <th>Which data</th>
            </tr>
          </thead>
          <tbody>
            {processors().map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                <td>{p.does}</td>
                <td>{p.data}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <p>If a company outside the European Economic Area handles data, it does so under an adequacy decision or the EU&apos;s standard contractual clauses. We do not sell data.</p>

      <h2>Your rights</h2>
      <p>
        You can ask for a copy of your data, have it corrected or deleted, object to its use, and take it elsewhere. Most of it you can do yourself in the app. For the rest, <Link href="/support">write to us</Link>. You can also complain to the data protection authority where you live.
      </p>
      <h2>Changes</h2>
      <p>If this notice changes in a way that matters to you, account holders get an email before it applies.</p>
      <p className="text-sm text-muted">Version of 23 December 2026</p>
    </Article>
  );
}
