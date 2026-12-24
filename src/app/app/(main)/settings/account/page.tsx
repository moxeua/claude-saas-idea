import type { Metadata } from "next";
import { DeleteAccount } from "@/components/app/delete-account";
import { ActionButton, ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { otherSessions } from "@/server/services/accounts";
import { requireContext } from "@/server/session";
import { changePasswordAction, saveProfileAction, signOutOthersAction } from "../../../actions";

export const metadata: Metadata = { title: "You" };

export default async function AccountPage() {
  const { user } = await requireContext();
  const others = await otherSessions(user.id, user.sessionId);
  return (
    <>
      <p className="text-muted">Signed in as {user.email}</p>
      <section className="border-t-[3px] border-ink pt-5">
        <ActionForm action={saveProfileAction} done="Saved.">
          <Field id="name" label="Your name">
            <input id="name" name="name" className="field max-w-md" defaultValue={user.name} required maxLength={80} autoComplete="name" />
          </Field>
          <label className="flex min-h-8 items-start gap-3">
            <input type="checkbox" name="tips" defaultChecked={!user.tipsOptOut} className="mt-1 size-5 accent-blue" />
            <span>Send me tips for getting started</span>
          </label>
          <Submit className="w-fit">Save</Submit>
        </ActionForm>
      </section>
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="mb-4 text-lg">Change your password</h2>
        <ActionForm clear action={changePasswordAction} done="Your password is changed. Other devices were signed out.">
          <Field id="current" label="Current password">
            <input id="current" name="current" type="password" className="field max-w-md" required autoComplete="current-password" />
          </Field>
          <Field id="next" label="New password" hint="At least 10 characters.">
            <input id="next" name="next" type="password" className="field max-w-md" required minLength={10} maxLength={200} autoComplete="new-password" aria-describedby="next-hint" />
          </Field>
          <Submit className="w-fit">Change password</Submit>
        </ActionForm>
      </section>
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="text-lg">Other devices</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">{others ? `You are also signed in on ${others === 1 ? "one other device" : `${others} other devices`} or browser${others === 1 ? "" : "s"}.` : "You are signed in here only."}</p>
        {others > 0 && <ActionButton look="plain" action={signOutOthersAction} busy="One moment">Sign out everywhere else</ActionButton>}
      </section>
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="text-lg">Delete your sign-in</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">If you are the only owner of an account with ballots, delete that account under Data first, or make somebody else an owner.</p>
        <DeleteAccount />
      </section>
    </>
  );
}
