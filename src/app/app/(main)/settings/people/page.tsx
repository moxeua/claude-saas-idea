import type { Metadata } from "next";
import { LeaveWorkspace, PeopleTable } from "@/components/app/people";
import { ActionForm, Submit } from "@/components/forms";
import { Field, LinkButton, Notice } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { listMembers } from "@/server/services/workspaces";
import { requireContext } from "@/server/session";
import { inviteAction } from "../../../actions";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const { workspace, role, plan, user } = await requireContext();
  const { members, invites } = await listMembers(workspace.id);
  const used = members.length + invites.filter((i) => i.expiresAt > new Date()).length;
  return (
    <>
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="mb-1 text-xl">People</h2>
        <p className="mb-4 text-muted">{used} of {plan.plan.people} on the {plan.plan.name} plan</p>
        <PeopleTable role={role} me={user.id} members={members.map((m) => ({ id: m.id, name: m.name, email: m.email, role: m.role }))} invites={invites.map((i) => ({ id: i.id, email: i.email, role: i.role, until: i.expiresAt > new Date() ? `Invited, until ${longDate(i.expiresAt)}` : "Invitation expired" }))} />
      </section>
      {role === "owner" && (used >= plan.plan.people ? (
        <Notice action={<LinkButton size="sm" look="plain" href="/app/settings/billing">See plans</LinkButton>}>The {plan.plan.name} plan covers {plan.plan.people} {plan.plan.people === 1 ? "person" : "people"}. A bigger plan lets you invite colleagues.</Notice>
      ) : (
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="mb-4 text-xl">Invite a colleague</h2>
          <ActionForm clear action={inviteAction} done="Invitation sent. It works for 7 days." className="grid max-w-lg gap-4">
            <Field id="email" label="Email"><input id="email" name="email" type="email" className="field" required /></Field>
            <Field id="role" label="Role" hint="Editors run ballots. Sellers see businesses, offers and orders, never voters."><select id="role" name="role" className="field max-w-52" defaultValue="editor" aria-describedby="role-hint"><option value="editor">Editor</option><option value="seller">Seller</option></select></Field>
            <Submit className="w-fit" busy="Sending">Send invitation</Submit>
          </ActionForm>
        </section>
      ))}
      {members.length > 1 && <LeaveWorkspace name={workspace.name} />}
    </>
  );
}
