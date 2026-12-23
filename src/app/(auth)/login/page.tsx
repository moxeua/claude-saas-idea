import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { currentUser } from "@/server/session";
import { logInAction } from "../actions";

export const metadata: Metadata = { title: "Sign in", alternates: { canonical: "/login" } };

export default async function LogInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentUser()) redirect("/app");
  const { next } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-2xl">Sign in</h1>
      <ActionForm action={logInAction}>
        <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
        <Field id="email" label="Email">
          <input id="email" name="email" type="email" className="field" autoComplete="email" required />
        </Field>
        <Field id="password" label="Password">
          <input id="password" name="password" type="password" className="field" autoComplete="current-password" required />
        </Field>
        <Submit busy="Signing in" className="w-full">
          Sign in
        </Submit>
      </ActionForm>
      <p className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <Link className="link" href="/forgot">
          Forgot your password?
        </Link>
        <Link className="link" href="/signup">
          Create an account
        </Link>
      </p>
    </>
  );
}
