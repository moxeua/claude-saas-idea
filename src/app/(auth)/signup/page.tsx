import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { TRIAL_DAYS } from "@/lib/plans";
import { currentUser } from "@/server/session";
import { signUpAction } from "../actions";

export const metadata: Metadata = { title: "Create an account", description: "Start free. No card needed.", alternates: { canonical: "/signup" } };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  if (await currentUser()) redirect("/app");
  const { ref } = await searchParams;
  const referral = typeof ref === "string" && /^[a-z0-9]{6,20}$/i.test(ref) ? ref : "";
  return (
    <>
      <h1 className="text-2xl">Create your account</h1>
      <p className="mt-2 mb-6 text-muted">You get every Team feature for {TRIAL_DAYS} days, then the Free plan. No card needed.</p>
      <ActionForm action={signUpAction}>
        <Field id="name" label="Your name">
          <input id="name" name="name" className="field" autoComplete="name" required maxLength={80} />
        </Field>
        <Field id="workspace" label="Company" hint="Your clients see this name on deliveries.">
          <input id="workspace" name="workspace" className="field" autoComplete="organization" required maxLength={80} aria-describedby="workspace-hint" />
        </Field>
        <Field id="email" label="Work email">
          <input id="email" name="email" type="email" className="field" autoComplete="email" required maxLength={254} />
        </Field>
        <Field id="password" label="Password" hint="At least 10 characters. A short sentence works well.">
          <input id="password" name="password" type="password" className="field" autoComplete="new-password" required minLength={10} maxLength={200} aria-describedby="password-hint" />
        </Field>
        <input type="hidden" name="referral" value={referral} />
        {referral && <p className="text-sm text-muted">You were referred by another team. Both of you get 500 extra leads a month once you check your first file.</p>}
        <Submit busy="Creating your account" className="w-full">
          Create account
        </Submit>
        <p className="text-sm text-muted">
          By creating an account you accept the <Link className="link" href="/terms">terms</Link> and the <Link className="link" href="/dpa">data processing agreement</Link>. The <Link className="link" href="/privacy">privacy notice</Link> explains what we store.
        </p>
      </ActionForm>
      <p className="mt-6 border-t border-line pt-5">
        Have an account? <Link className="link" href="/login">Sign in</Link>
      </p>
    </>
  );
}
