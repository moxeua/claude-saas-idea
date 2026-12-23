import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { Field, PageTitle, Sheet } from "@/components/ui";
import { requireContext } from "@/server/session";
import { changePasswordAction, deleteAccountAction, saveProfileAction } from "../../../actions";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const { user } = await requireContext();
  return (
    <>
      <PageTitle lead={user.email}>Your account</PageTitle>
      <Sheet>
        <ActionForm action={saveProfileAction} done="Saved.">
          <Field id="name" label="Your name">
            <input id="name" name="name" className="field max-w-md" defaultValue={user.name} required maxLength={80} autoComplete="name" />
          </Field>
          <label className="flex min-h-8 items-start gap-3">
            <input type="checkbox" name="tips" defaultChecked={!user.tipsOptOut} className="mt-1 size-5 accent-action" />
            <span>Send me tips for getting started</span>
          </label>
          <Submit className="w-fit">Save</Submit>
        </ActionForm>
      </Sheet>
      <Sheet>
        <h2 className="mb-4 text-lg">Change your password</h2>
        <ActionForm action={changePasswordAction} done="Your password is changed. Other devices were signed out.">
          <Field id="current" label="Current password">
            <input id="current" name="current" type="password" className="field max-w-md" required autoComplete="current-password" />
          </Field>
          <Field id="next" label="New password" hint="At least 10 characters.">
            <input id="next" name="next" type="password" className="field max-w-md" required minLength={10} maxLength={200} autoComplete="new-password" aria-describedby="next-hint" />
          </Field>
          <Submit className="w-fit">Change password</Submit>
        </ActionForm>
      </Sheet>
      <Sheet>
        <h2 className="text-lg">Delete your account</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">If you are the only owner of a workspace, delete the workspace first or make someone else an owner.</p>
        <ActionForm action={deleteAccountAction}>
          <Field id="password" label="Your password">
            <input id="password" name="password" type="password" className="field max-w-md" required autoComplete="current-password" />
          </Field>
          <Submit look="danger" className="w-fit" busy="Deleting">
            Delete account
          </Submit>
        </ActionForm>
      </Sheet>
    </>
  );
}
