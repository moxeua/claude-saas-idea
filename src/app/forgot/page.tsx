import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { forgotAction } from "../actions";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-2xl">Reset your password</h1>
      <p className="mt-2 mb-6 text-muted">Enter your email address and we send you a link that works for one hour.</p>
      <ActionForm action={forgotAction} done="If this address has an account, the email is on its way. Look in the spam folder too.">
        <Field id="email" label="Email">
          <input id="email" name="email" type="email" className="field" autoComplete="email" required />
        </Field>
        <Submit busy="Sending">Send the link</Submit>
      </ActionForm>
      <p className="mt-6 border-t border-line pt-5">
        <Link className="link" href="/login">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
