import { ActionButton, ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Button, PageTitle, Tag } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { listWorkspacesForAdmin } from "@/server/services/admin";
import { requireAdmin } from "@/server/session";
import { grantAction, suspendAction } from "../actions";

export default async function WorkspacesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = (await searchParams).q ?? "";
  const rows = await listWorkspacesForAdmin(q);
  return (
    <>
      <PageTitle lead="Accounts, plans and counts. Leads cannot be read here.">Workspaces</PageTitle>
      <form className="flex max-w-lg gap-3" role="search">
        <input name="q" type="search" defaultValue={q} aria-label="Search by name or email" placeholder="Name or email" className="field" />
        <Button type="submit" look="plain">
          Search
        </Button>
      </form>
      {rows.length === 0 && <p className="text-muted">No workspace found.</p>}
      <ul className="grid gap-px border border-line bg-line">
        {rows.map((w) => (
          <li key={w.id} className="grid gap-x-8 gap-y-3 bg-paper p-4 text-sm sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
                {w.name} {w.suspendedAt && <Tag tone="pink">Suspended</Tag>}
              </p>
              <p className="break-all text-muted">{w.owner ?? "No owner"}</p>
              <p className="text-muted">
                Since {longDate(w.createdAt)}, {w.people} {w.people === 1 ? "person" : "people"}
              </p>
            </div>
            <div>
              <p>
                <b>{w.plan.plan.name}</b> ({{ paid: "paid", trial: `trial, ${w.plan.trialDaysLeft} days left`, granted: `given${w.grantedUntil ? ` until ${longDate(w.grantedUntil)}` : ""}`, free: "free" }[w.plan.reason]})
              </p>
              <p className="text-muted">
                {w.used.toLocaleString("en-US")} of {w.plan.leads.toLocaleString("en-US")} leads this month, {w.total.toLocaleString("en-US")} in total
              </p>
              <p className="text-muted">{w.activatedAt ? `First file on ${longDate(w.activatedAt)}` : "No file checked yet"}</p>
            </div>
            <div className="grid content-start gap-2">
              <ActionForm action={grantAction.bind(null, w.id)} done="Saved." className="flex flex-wrap items-center gap-2">
                <select name="plan" aria-label={`Give ${w.name} a plan`} className="field max-w-36" defaultValue={w.grantedPlan ?? "none"}>
                  <option value="none">No gift</option>
                  <option value="solo">Solo</option>
                  <option value="team">Team</option>
                  <option value="network">Network</option>
                </select>
                <input name="days" type="number" min={1} max={3650} defaultValue={30} aria-label="Days" className="field max-w-24" />
                <Submit size="sm" look="plain">
                  Give
                </Submit>
              </ActionForm>
              {w.suspendedAt ? (
                <ActionButton size="sm" look="plain" action={suspendAction.bind(null, w.id, false)}>
                  Lift the suspension
                </ActionButton>
              ) : (
                <ConfirmButton size="sm" look="quiet" className="w-fit" title={`Suspend ${w.name}?`} text="Nobody can use the workspace and its client links stop working until you lift it. Nothing is deleted." confirm="Suspend" action={suspendAction.bind(null, w.id, true)}>
                  Suspend
                </ConfirmButton>
              )}
            </div>
          </li>
        ))}
      </ul>
      {rows.length === 200 && <p className="text-sm text-muted">Showing the 200 newest. Search to find others.</p>}
    </>
  );
}
