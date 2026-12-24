"use client";
import { useState } from "react";
import { ActionForm, Submit } from "@/components/forms";
import { LinkButton } from "@/components/ui";
import { verifyAction } from "./actions";

/** A button instead of confirming on open, because mail scanners open every link. */
export function ConfirmAddress({ token }: { token: string }) {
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
      <p className="mt-2 mb-6 text-muted">Press the button to finish.</p>
      <ActionForm action={verifyAction} onDone={() => setDone(true)}>
        <input type="hidden" name="token" value={token} />
        <Submit busy="Confirming">Confirm my address</Submit>
      </ActionForm>
    </>
  );
}
