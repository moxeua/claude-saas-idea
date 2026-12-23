import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Field, Logo } from "@/components/ui";
import { DeleteAccount } from "@/components/app/delete-account";
import { listWorkspaces, requireUser } from "@/server/session";
import { logOutAction } from "@/app/(auth)/actions";
import { newWorkspaceAction } from "../actions";

export const metadata: Metadata = { title: "New workspace" };

export default async function NewWorkspacePage() {
  const user = await requireUser();
  const mine = await listWorkspaces(user.id);
  return (
    <main id="main" className="mx-auto grid max-w-lg gap-8 px-4 py-10 sm:py-16">
      <Logo />
      <div className="sheet p-6 sm:p-8">
        <h1 className="text-2xl">New workspace</h1>
        <p className="mt-2 mb-6 text-muted">A workspace has its own clients, people and plan. {mine.length ? "The trial belongs to your first workspace, so this one starts on the Free plan." : ""}</p>
        <ActionForm action={newWorkspaceAction}>
          <Field id="name" label="Company or team" hint="Your clients see this name on deliveries.">
            <input id="name" name="name" className="field" required maxLength={80} aria-describedby="name-hint" />
          </Field>
          <Submit busy="Creating">Create workspace</Submit>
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
    </main>
  );
}
