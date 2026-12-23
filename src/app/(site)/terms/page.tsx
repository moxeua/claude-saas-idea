import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { DraftNotice, Operator, operatorName } from "@/components/site/operator";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata: Metadata = { title: "Terms of service", description: "The agreement for using Passmuster.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <Article title="Terms of service" lead="The agreement between you and us for using Passmuster.">
      <DraftNotice />
      <h2>1. The parties</h2>
      <Operator />
      <p>These terms apply between {operatorName()} (“we”) and the company that opens a workspace (“you”). Passmuster is for businesses, not for consumers. Whoever creates a workspace confirms that they may do so for their company.</p>
      <h2>2. What the service does</h2>
      <p>Passmuster compares lead files with rules you enter, lets your clients accept or refuse leads, and keeps count of the results. It checks what is written in a file. It does not confirm that a person, a company, an email address or a phone number is real, and it does not promise that a client accepts a lead. The comparison of a refusal with the spec is information for your decision. It is not legal advice and does not decide a dispute.</p>
      <h2>3. Your data</h2>
      <p>The leads and lists you upload stay yours. You give us the right to process them only to run the service for you. You confirm that you are allowed to use and pass on the personal data you upload, and that you do not upload special categories of data, such as health data, or data of children. The <Link href="/dpa">data processing agreement</Link> is part of these terms.</p>
      <h2>4. Fair use</h2>
      <p>You may not use the service to send unwanted messages, to share data you obtained unlawfully, to get into other workspaces, or to overload it. You may not resell access without our agreement. If a workspace breaks these rules or puts others at risk, we can suspend it. Unless there is an emergency, we write to you first.</p>
      <h2>5. Trial, plans and payment</h2>
      <p>A new workspace has the features of the Team plan for {TRIAL_DAYS} days. After that it moves to the Free plan unless you buy one. Paid plans renew every month or year until you cancel. You can cancel in the settings at any time, and the plan then works until the end of the period you paid for. If you write to us within 14 days of your first payment, you get it back in full.</p>
      <p>Paid plans are sold by Paddle.com, which is the seller on your invoice. Paddle&apos;s own buyer terms apply to the payment. If we raise a price, you hear about it by email at least 30 days before it applies to your next renewal.</p>
      <h2>6. Availability</h2>
      <p>We work to keep the service running and your data intact, but we do not promise that it never stops. Keep your own copies of files and statements you need by law. If we change the service in a way that takes away something important you paid for, you can cancel and get back the unused part of your payment.</p>
      <h2>7. Liability</h2>
      <p>We are liable without limit for intent, gross negligence, and injury to life, body or health, and where the law does not allow a limit. Otherwise our liability for all claims in a year is limited to what you paid us in the 12 months before the damage, or 100 US dollars if that is more. We are not liable for lost profit, or for leads that a client refuses.</p>
      <h2>8. Ending the agreement</h2>
      <p>You can delete your workspace at any time. We can end the agreement with 30 days&apos; notice, or at once if you seriously break these terms. When it ends, you can download your data until the workspace is deleted.</p>
      <h2>9. Changes and law</h2>
      <p>If we change these terms, we write to you at least 30 days before. If you do not agree, you can end the agreement before the change applies. The law of the country where the operator named above has its seat applies, and the courts there are responsible, unless mandatory law says otherwise.</p>
      <p className="text-sm text-muted">Version of 23 December 2026</p>
    </Article>
  );
}
