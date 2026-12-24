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

const FOR_VOTERS: [string, React.ReactNode][] = [
  ["The code did not arrive", "Look in the spam folder for a mail with six digits in the subject. You can ask for a new one on the ballot after a minute. Codes work for a short time, and only the newest one works."],
  ["I want to change my vote", "Open the ballot again in the same browser. Your choices are filled in, and you can change them until voting closes. In another browser, use the same email address and confirm it again."],
  ["A business is missing, or should not be there", "The publisher decides about names. Use “Something wrong?” on the page of that name, or write to the address on the ballot."],
  ["Please delete my address", <>Write to the publisher named on the ballot. It can erase your address, and your anonymous vote stays. <Link className="link" href="/privacy#voters">What is stored about voters</Link></>],
];
const FOR_PAPERS: [string, React.ReactNode][] = [
  ["The list I pasted looks wrong", "Categories should stand on lines of their own, with the names below. You can move, rename and delete everything in the preview before it is saved."],
  ["A vote is set aside, but we know the reader", "Open Voters on the ballot, choose the vote, and bring it back with a reason. The reason is public, the reader’s name is not."],
  ["Voting should end earlier", "It cannot, because somebody may still be planning to vote. The closing date can only move later."],
  ["We published a wrong name", "Put the spelling right under Names, also after the winners are out. The result itself cannot change after the count."],
];

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const user = await currentUser();
  const wanted = (await searchParams).topic;
  const topic = wanted === "ballot" ? "Something wrong on a ballot" : wanted === "plans" ? "Plans and payment" : "";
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
          <Field id="message" label="Message" hint="If it is about a ballot, tell us its address.">
            <textarea id="message" name="message" rows={7} className="field" required minLength={10} maxLength={4000} aria-describedby="message-hint" />
          </Field>
          <Submit className="w-fit" busy="Sending">
            Send
          </Submit>
        </ActionForm>
      </div>
      <div className="grid content-start gap-12 lg:pt-2">
        {([["You voted, or tried to", FOR_VOTERS], ["You run a ballot", FOR_PAPERS]] as const).map(([title, rows]) => (
          <section key={title}>
            <h2 className="text-xl">{title}</h2>
            <div className="mt-4 border-t-[3px] border-ink">
              {rows.map(([q, a]) => (
                <details key={q} className="group border-b border-line">
                  <summary className="flex min-h-12 list-none items-center justify-between gap-6 py-2.5 font-semibold">{q}<span className="shrink-0 text-2xl font-normal text-blue group-open:rotate-45" aria-hidden="true">+</span></summary>
                  <p className="max-w-prose pb-4">{a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
