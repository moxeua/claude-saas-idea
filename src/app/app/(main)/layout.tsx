import { and, count, eq } from "drizzle-orm";
import Link from "next/link";
import { Tabs } from "@/components/app/tabs";
import { WorkspaceMenu } from "@/components/app/workspace-menu";
import { VerifyBanner } from "@/components/app/verify-banner";
import { LinkButton, Logo, Notice } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { withWorkspace } from "@/server/db/client";
import { leads } from "@/server/db/schema";
import { isAdminEmail } from "@/server/env";
import { listWorkspaces, requireContext } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, workspace, plan } = await requireContext();
  const workspaces = await listWorkspaces(user.id);
  const openRefusals = await withWorkspace(workspace.id, async (tx) => (await tx.select({ n: count() }).from(leads).where(and(eq(leads.status, "refused"), eq(leads.response, "open"))))[0]!.n);
  return (
    <>
      <header className="border-b border-line bg-sheet no-print">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex min-h-15 items-center justify-between gap-4">
            <Link href="/app" aria-label="Passmuster, campaigns">
              <Logo />
            </Link>
            <WorkspaceMenu current={{ id: workspace.id, name: workspace.name }} workspaces={workspaces.map(({ id, name }) => ({ id, name }))} user={{ name: user.name, email: user.email }} admin={user.emailVerifiedAt !== null && isAdminEmail(user.email)} />
          </div>
          <Tabs openRefusals={openRefusals} />
        </div>
      </header>
      <main id="main" className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-7 px-4 pt-7 pb-24 sm:px-6">
        {!user.emailVerifiedAt && <VerifyBanner email={user.email} />}
        {plan.reason === "trial" && plan.trialDaysLeft! <= 5 && (
          <Notice action={<LinkButton href="/app/settings/billing" size="sm" look="plain">See plans</LinkButton>}>
            Your trial ends on {longDate(workspace.trialEndsAt!)}. After that the workspace is on the Free plan, and nothing is deleted.
          </Notice>
        )}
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
