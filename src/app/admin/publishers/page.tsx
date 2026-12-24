import { ActionButton, ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Button, PageTitle, Tag } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { PAID_PLANS, PLANS } from "@/lib/plans";
import { many, num } from "@/lib/words";
import { listWorkspacesForAdmin } from "@/server/services/admin";
import { requireAdmin } from "@/server/session";
import { grantAction, suspendAction } from "../actions";

export default async function PublishersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = String((await searchParams).q ?? "");
  const rows = await listWorkspacesForAdmin(q);
  return (
    <>
      <PageTitle lead="Accounts, plans and counts. Voters and standings cannot be read here.">Publishers</PageTitle>
      <form className="flex max-w-lg gap-3" role="search"><input name="q" type="search" defaultValue={q} aria-label="Search by name or email" placeholder="Name or email" className="field" /><Button type="submit" look="plain">Search</Button></form>
      {!rows.length && <p className="text-muted">Nobody found.</p>}
      <ul className="border-t-[3px] border-ink">
        {rows.map((w) => (
          <li key={w.id} className="grid gap-x-8 gap-y-3 border-b border-line py-4 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-base font-semibold">{w.name} {w.suspendedAt && <Tag tone="red">Paused</Tag>}</p>
              <p className="break-all text-muted">{w.owner ?? "No owner"}</p>
              <p className="text-muted">Since {longDate(w.createdAt)}, {many(w.people, "person", "people")}</p>
            </div>
            <div>
              <p><b>{w.plan.plan.name}</b> ({{ paid: "paid", granted: `given${w.grantedUntil ? ` until ${longDate(w.grantedUntil)}` : ""}`, free: "free" }[w.plan.reason]})</p>
              <p className="text-muted">{many(w.ballots, "ballot")}, {w.open} open, {num(w.voters)} voters in all</p>
            </div>
            <div className="grid content-start gap-2">
              <ActionForm action={grantAction.bind(null, w.id)} done="Saved." className="flex flex-wrap items-center gap-2">
                <select name="plan" aria-label={`Give ${w.name} a plan`} className="field w-36" defaultValue={w.grantedPlan ?? "none"}><option value="none">No gift</option>{PAID_PLANS.map((p) => <option key={p} value={p}>{PLANS[p].name}</option>)}</select>
                <input name="days" type="number" min={1} max={3650} defaultValue={30} aria-label="Days" className="field w-24" />
                <Submit size="sm" look="plain">Give</Submit>
              </ActionForm>
              {w.suspendedAt ? <ActionButton size="sm" look="plain" action={suspendAction.bind(null, w.id, false)}>Let them back in</ActionButton>
                : <ConfirmButton size="sm" look="quiet" className="w-fit" title={`Pause ${w.name}?`} text="Nobody can use the account, and its ballots go offline until you let them back in. Nothing is deleted." confirm="Pause the account" action={suspendAction.bind(null, w.id, true)}>Pause</ConfirmButton>}
            </div>
          </li>
        ))}
      </ul>
      {rows.length === 200 && <p className="text-sm text-muted">Showing the 200 newest. Search to find others.</p>}
    </>
  );
}
