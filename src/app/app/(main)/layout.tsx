import Link from "next/link";
import { MainNav } from "@/components/app/tabs";
import { VerifyBanner } from "@/components/app/verify-banner";
import { WorkspaceMenu } from "@/components/app/workspace-menu";
import { LinkButton, Logo, Notice } from "@/components/ui";
import { isAdminEmail } from "@/server/env";
import { waitingFor } from "@/server/services/selling";
import { listWorkspaces, requireContext } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, workspace, role } = await requireContext();
  const [workspaces, waiting] = await Promise.all([listWorkspaces(user.id), waitingFor(workspace.id, new Date(0))]);
  return (
    <>
      <header className="on-ink no-print bg-ink text-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-4 pt-1 sm:px-6 sm:pt-0">
          <Link href="/app" aria-label="Fairest, your ballots" className="mr-auto py-2 sm:mr-0"><Logo /></Link>
          <MainNav seller={role === "seller"} waiting={waiting.claims} />
          <div className="sm:ml-auto"><WorkspaceMenu current={{ id: workspace.id, name: workspace.name }} workspaces={workspaces.map(({ id, name }) => ({ id, name }))} user={{ name: user.name, email: user.email }} admin={user.emailVerifiedAt !== null && isAdminEmail(user.email)} /></div>
        </div>
      </header>
      <main id="main" className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 pt-8 pb-24 sm:px-6">
        {!user.emailVerifiedAt && <VerifyBanner email={user.email} />}
        {workspace.billingStatus === "past_due" && (
          <Notice kind="warning" title="Your last payment did not go through" action={<LinkButton href="/app/settings/billing" size="sm" look="plain">Update payment details</LinkButton>}>
            Your plan keeps working while the payment is tried again.
          </Notice>
        )}
        {children}
      </main>
    </>
  );
}
