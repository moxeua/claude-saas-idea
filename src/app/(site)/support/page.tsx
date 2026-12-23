import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { emailConnected } from "@/server/email/send";
import { env } from "@/server/env";
import { SUPPORT_TOPICS } from "@/server/services/support";
import { currentUser } from "@/server/session";
import { supportAction } from "./actions";

export const metadata: Metadata = { title: "Support", description: "Ask a question or report a problem.", alternates: { canonical: "/support" } };

const HELP: [string, React.ReactNode][] = [
  ["My file is not read correctly", "Save it as XLSX or as CSV in UTF-8. Column names have to be in one row above the leads. Rows above the column names are skipped."],
  ["A lead fails although it fits", "The reason is next to the lead. Correct the value with Edit, or choose the lead and let it through with a note. If the rule read the value wrongly, send us the value."],
  ["The client cannot open the page", "Open the delivery and look if the link is switched on and if there is a passcode. You can copy the link there and send it yourself."],
  ["A person asks to be deleted", <>Go to <Link className="link" href="/app/settings/data">Data and history</Link> in the settings, enter the email address, and choose Erase.</>],
];

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const user = await currentUser();
  const topic = (await searchParams).topic === "abuse" ? "Report abuse" : "";
  const { SUPPORT_EMAIL } = env();
  return (
    <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-12 px-4 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-2">
      <div>
        <h1 className="text-3xl">Support</h1>
        <p className="mt-3 mb-7 max-w-prose text-lg text-muted">Write to us, and a person answers by email.{SUPPORT_EMAIL ? ` Or write to ${SUPPORT_EMAIL}.` : ""}</p>
        <ActionForm clear action={supportAction} done={emailConnected() ? "We got your message. A confirmation is in your email, and the answer goes to the same address." : "We got your message. The answer goes to the address you entered."} className="grid gap-5">
          <Field id="email" label="Your email">
            <input id="email" name="email" type="email" className="field" defaultValue={user?.email} required autoComplete="email" maxLength={254} />
          </Field>
          <Field id="topic" label="What is it about?">
            <select id="topic" name="topic" className="field" defaultValue={topic} required>
              <option value="">Choose a topic</option>
              {SUPPORT_TOPICS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field id="message" label="Message" hint="Please do not send lead data. Describe the row instead.">
            <textarea id="message" name="message" rows={7} className="field" required minLength={10} maxLength={4000} aria-describedby="message-hint" />
          </Field>
          <Submit className="w-fit" busy="Sending">
            Send
          </Submit>
        </ActionForm>
      </div>
      <section aria-labelledby="help" className="lg:pt-2">
        <h2 id="help" className="text-xl">
          Quick answers
        </h2>
        <dl className="mt-4 border-t border-line">
          {HELP.map(([q, a]) => (
            <div key={q} className="border-b border-line py-5">
              <dt className="font-head text-lg font-bold">{q}</dt>
              <dd className="mt-1 text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
