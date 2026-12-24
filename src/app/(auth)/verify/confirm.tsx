"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm, Submit } from "@/components/forms";
import { Field, LinkButton } from "@/components/ui";
import { verifyAction } from "./actions";

/** A button instead of confirming on open, because mail scanners open every link. In another browser than the one that signed up it also asks for the password. */
export function ConfirmAddress({ token, elsewhere }: { token: string; elsewhere: boolean }) {
  const [done, setDone] = useState(false);
  if (done)
    return (
      <>
        <h1 className="text-2xl">Your address is confirmed</h1>
        <p className="mt-2 mb-6 text-muted">You can now make a ballot public and invite colleagues.</p>
        <LinkButton href="/app">Open Fairest</LinkButton>
      </>
    );
  return (
    <>
      <h1 className="text-2xl">Confirm your email address</h1>
      <p className="mt-2 mb-6 text-muted">{elsewhere ? "You opened this link in another browser than the one you signed up in, so we also need the password you chose." : "Press the button to finish."}</p>
      <ActionForm action={verifyAction} onDone={() => setDone(true)}>
        <input type="hidden" name="token" value={token} />
        {elsewhere && <Field id="password" label="Password"><input id="password" name="password" type="password" autoComplete="current-password" className="field" required maxLength={200} /></Field>}
        <Submit busy="Confirming">Confirm my address</Submit>
      </ActionForm>
      {elsewhere && <p className="mt-6 text-sm text-muted">You never signed up? Then somebody typed your address, and nothing happens if you close this page. To take the account over, <Link className="link" href="/forgot">set a new password</Link>.</p>}
    </>
  );
}
