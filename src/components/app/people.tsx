"use client";
import { cancelInviteAction, changeRoleAction, leaveWorkspaceAction, removeMemberAction } from "@/app/app/actions";
import { ActionButton, ConfirmButton, useAction } from "../forms";

const ROLE = { owner: "Owner", admin: "Admin", member: "Member" } as const;
type Role = keyof typeof ROLE;

export function PeopleTable({ members, invites, role, me }: { members: { id: string; name: string; email: string; role: Role }[]; invites: { id: string; email: string; role: Role; until: string }[]; role: Role; me: string }) {
  return (
    <ul>
      {members.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
          <div className="min-w-0">
            <p className="font-semibold">
              {m.name} {m.id === me && <span className="font-normal text-muted">(you)</span>}
            </p>
            <p className="truncate text-sm text-muted">{m.email}</p>
          </div>
          {role === "owner" && m.id !== me ? (
            <div className="flex flex-wrap items-center gap-2">
              <RolePicker id={m.id} name={m.name} role={m.role} />
              <ConfirmButton look="quiet" size="sm" title={`Remove ${m.name}?`} text="They lose access at once. Their work stays." confirm="Remove" action={() => removeMemberAction(m.id)}>
                Remove
              </ConfirmButton>
            </div>
          ) : (
            <span className="text-sm">{ROLE[m.role]}</span>
          )}
        </li>
      ))}
      {invites.map((i) => (
        <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate">{i.email}</p>
            <p className="text-sm text-muted">
              {i.until}, as {ROLE[i.role].toLowerCase()}
            </p>
          </div>
          {role !== "member" && (
            <ActionButton look="quiet" size="sm" action={() => cancelInviteAction(i.id)}>
              Cancel invitation
            </ActionButton>
          )}
        </li>
      ))}
    </ul>
  );
}
function RolePicker({ id, name, role }: { id: string; name: string; role: Role }) {
  const { pending, error, run } = useAction();
  return (
    <>
      <select aria-label={`Role of ${name}`} className="field max-w-36" value={role} disabled={pending} onChange={(e) => run(() => changeRoleAction(id, e.target.value))}>
        {Object.entries(ROLE).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="text-sm font-semibold text-pink-ink">
          {error}
        </span>
      )}
    </>
  );
}
export function LeaveWorkspace({ name }: { name: string }) {
  return (
    <div>
      <ConfirmButton look="quiet" title={`Leave ${name}?`} text="You lose access at once. Someone has to invite you again to come back." confirm="Leave workspace" action={leaveWorkspaceAction}>
        Leave this workspace
      </ConfirmButton>
    </div>
  );
}
