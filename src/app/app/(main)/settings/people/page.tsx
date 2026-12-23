import type { Metadata } from "next";
import { LeaveWorkspace, PeopleTable } from "@/components/app/people";
import { ActionForm, Submit } from "@/components/forms";
import { Field, LinkButton, Notice, PageTitle, Sheet } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { listMembers } from "@/server/services/workspaces";
import { requireContext } from "@/server/session";
import { inviteAction } from "../../../actions";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const { workspace, role, plan, user } = await requireContext();
  const { members, invites } = await listMembers(workspace.id);
  const open = invites.filter((i) => i.expiresAt > new Date());
  const used = members.length + open.length;
  return (
    <>
      <PageTitle lead={`${members.length} of ${plan.plan.people} ${plan.plan.people === 1 ? "person" : "people"} on the ${plan.plan.name} plan`}>People</PageTitle>
      <Sheet>
        <PeopleTable role={role} me={user.id} members={members.map((m) => ({ id: m.id, name: m.name, email: m.email, role: m.role }))} invites={invites.map((i) => ({ id: i.id, email: i.email, role: i.role, until: i.expiresAt > new Date() ? `Invited, until ${longDate(i.expiresAt)}` : "Invitation expired" }))} />
      </Sheet>
      {role !== "member" &&
        (used >= plan.plan.people ? (
          <Notice action={<LinkButton size="sm" href="/app/settings/billing">See plans</LinkButton>}>
            The {plan.plan.name} plan covers {plan.plan.people} {plan.plan.people === 1 ? "person" : "people"}. A bigger plan lets you invite colleagues.
          </Notice>
        ) : (
          <Sheet>
            <h2 className="mb-4 text-lg">Invite a colleague</h2>
            <ActionForm clear action={inviteAction} done="Invitation sent. It works for 7 days.">
              <Field id="email" label="Email">
                <input id="email" name="email" type="email" className="field max-w-md" required />
              </Field>
              <Field id="role" label="Role" hint="Members work on campaigns. Admins can also delete campaigns and manage people, keys and data.">
                <select id="role" name="role" className="field max-w-52" defaultValue="member" aria-describedby="role-hint">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </Field>
              <Submit className="w-fit" busy="Sending">
                Send invitation
              </Submit>
            </ActionForm>
          </Sheet>
        ))}
      {members.length > 1 && <LeaveWorkspace name={workspace.name} />}
    </>
  );
}
