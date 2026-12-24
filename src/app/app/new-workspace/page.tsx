import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Field, Logo } from "@/components/ui";
import { DeleteAccount } from "@/components/app/delete-account";
import { listWorkspaces, requireUser } from "@/server/session";
import { logOutAction } from "@/app/(auth)/actions";
import { newWorkspaceAction } from "../actions";

export const metadata: Metadata = { title: "New account" };

export default async function NewWorkspacePage() {
  const user = await requireUser();
  const mine = await listWorkspaces(user.id);
  return (
    <main id="main" className="grid min-h-dvh content-start justify-items-center bg-field px-4 py-10 sm:py-16">
      <div className="grid w-full max-w-lg gap-8">
      <Logo />
      <div className="sheet p-6 sm:p-8">
        <h1 className="text-2xl">New account</h1>
        <p className="mt-2 mb-6 text-muted">An account has its own papers, people and plan. It starts on the Free plan.</p>
        <ActionForm action={newWorkspaceAction}>
          <Field id="name" label="Name of the account" hint="Only you and your colleagues see it.">
            <input id="name" name="name" className="field" required maxLength={80} aria-describedby="name-hint" />
          </Field>
          <Submit busy="Creating">Create the account</Submit>
        </ActionForm>
        <div className="mt-6 border-t border-line pt-5">
          {mine.length ? (
            <Link href="/app" className="link">
              Back to {mine[0]!.name}
            </Link>
          ) : (
            <div className="grid gap-4">
              <form action={logOutAction}>
                <button className="link">Sign out</button>
              </form>
              <details>
                <summary className="link w-fit cursor-pointer">Delete your account</summary>
                <DeleteAccount className="mt-4" />
              </details>
            </div>
          )}
        </div>
      </div>
      </div>
    </main>
  );
}
