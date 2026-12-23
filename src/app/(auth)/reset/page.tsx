import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { Field, LinkButton } from "@/components/ui";
import { resetAction } from "../actions";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token)
    return (
      <>
        <h1 className="text-2xl">This link is not complete</h1>
        <p className="mt-2 mb-6 text-muted">Open the link from the email again, or ask for a new one.</p>
        <LinkButton href="/forgot">Ask for a new link</LinkButton>
      </>
    );
  return (
    <>
      <h1 className="text-2xl">Choose a new password</h1>
      <p className="mt-2 mb-6 text-muted">All other devices are signed out when you save it.</p>
      <ActionForm action={resetAction}>
        <input type="hidden" name="token" value={token} />
        <Field id="password" label="New password" hint="At least 10 characters.">
          <input id="password" name="password" type="password" className="field" autoComplete="new-password" required minLength={10} maxLength={200} aria-describedby="password-hint" />
        </Field>
        <Submit>Save password</Submit>
      </ActionForm>
    </>
  );
}
