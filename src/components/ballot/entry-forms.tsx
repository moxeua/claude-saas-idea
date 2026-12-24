"use client";
import { claimAction, reportAction } from "@/app/(paper)/[publication]/[ballot]/actions";
import { ActionForm, Submit } from "../forms";
import { Field } from "../ui";

type At = { where: [string, string]; nominee: string; paper: string };
export function ClaimForm({ where, nominee, paper }: At) {
  return (
    <ActionForm clear action={claimAction.bind(null, where, nominee)} done="Look in your mail and press the button there. After that the paper has a look.">
      <p className="max-w-prose text-muted">You get a poster with a QR code, pictures to post, and a badge if you win. It costs nothing. {paper} checks that it is you.</p>
      <Field id="contact" label="Your name"><input id="contact" name="contact" className="field max-w-md" autoComplete="name" required maxLength={80} /></Field>
      <Field id="claim-email" label="Email address of the business"><input id="claim-email" name="email" type="email" className="field max-w-md" autoComplete="email" required maxLength={254} /></Field>
      <Submit look="own" className="w-fit" busy="Sending">This is my business</Submit>
    </ActionForm>
  );
}
export function ReportForm({ where, nominee, paper }: At) {
  return (
    <ActionForm clear action={reportAction.bind(null, where, nominee)} done={`Thank you. ${paper} and Fairest both got your message.`}>
      <Field id="kind" label="What is it about?">
        <select id="kind" name="kind" className="field max-w-md"><option value="wrong">Something is wrong with this entry</option><option value="remove">I am this business or person and do not want to be listed</option><option value="abuse">Offensive or unlawful</option></select>
      </Field>
      <Field id="message" label="Tell us more"><textarea id="message" name="message" rows={4} className="field" required maxLength={2000} /></Field>
      <Field id="report-email" label="Your email address" hint="For an answer."><input id="report-email" name="email" type="email" className="field max-w-md" autoComplete="email" required maxLength={254} aria-describedby="report-email-hint" /></Field>
      <Submit look="own" className="w-fit" busy="Sending">Send</Submit>
    </ActionForm>
  );
}
export function OutLink({ where, nominee, href }: { where: [string, string]; nominee: string; href: string }) {
  return <a className="link font-semibold" href={href} rel="sponsored nofollow noopener" target="_blank" onClick={() => navigator.sendBeacon(`/api/seen/${where.join("/")}/${nominee}`)}>{new URL(href).hostname.replace(/^www\./, "")}</a>;
}
