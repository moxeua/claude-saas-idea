import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { Field, LinkButton, Notice } from "@/components/ui";
import { findInvite } from "@/server/services/accounts";
import { currentUser } from "@/server/session";
import { acceptInviteAction, logOutAction } from "../../actions";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite, user] = [await findInvite(token), await currentUser()];
  if (!invite)
    return (
      <>
        <h1 className="text-2xl">This invitation has expired</h1>
        <p className="mt-2 mb-6 text-muted">It was already used, or it is older than 7 days. Ask your colleague to send a new one.</p>
        <LinkButton href="/login">Sign in</LinkButton>
      </>
    );
  const mine = user?.email === invite.email;
  return (
    <>
      <h1 className="text-2xl">Join {invite.workspace}</h1>
      <p className="mt-2 mb-6 text-muted">The invitation is for {invite.email}.</p>
      {user && !mine ? (
        <div className="grid gap-4">
          <Notice kind="warning">You are signed in as {user.email}. Sign out first, then open the link again.</Notice>
          <form action={logOutAction}>
            <Submit look="plain">Sign out</Submit>
          </form>
        </div>
      ) : !user && invite.hasAccount ? (
        <LinkButton href={`/login?next=/invite/${token}`}>Sign in to accept</LinkButton>
      ) : (
        <ActionForm action={acceptInviteAction}>
          <input type="hidden" name="token" value={token} />
          {!user && (
            <>
              <Field id="name" label="Your name">
                <input id="name" name="name" className="field" autoComplete="name" required maxLength={80} />
              </Field>
              <Field id="password" label="Password" hint="At least 10 characters.">
                <input id="password" name="password" type="password" className="field" autoComplete="new-password" required minLength={10} aria-describedby="password-hint" />
              </Field>
            </>
          )}
          <Submit busy="Joining">{user ? "Join" : "Create account and join"}</Submit>
        </ActionForm>
      )}
    </>
  );
}
