import { Prepare } from "@/components/desk/ready";
import { ConfirmButton } from "@/components/forms";
import { PageTitle, Tag } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { many } from "@/lib/words";
import { listReady, READY_DAYS } from "@/server/services/ready";
import { requireAdmin } from "@/server/session";
import { dropReadyAction } from "../actions";

export default async function ReadyBallotsPage() {
  await requireAdmin();
  const rows = await listReady();
  const now = new Date();
  return (
    <>
      <PageTitle lead={`Paste the winners a paper published, and get a private link to a finished draft. The link is good for ${READY_DAYS} days. Whoever takes it over opens an account of their own.`}>Ballots for papers</PageTitle>
      <Prepare year={now.getFullYear() + (now.getMonth() > 9 ? 1 : 0)} />
      {rows.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Links</h2>
          <ul className="border-t-[3px] border-ink">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-line py-3 text-sm">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-base font-semibold">{r.paper}{r.takenAt ? <Tag tone="blue">Taken over</Tag> : r.openedAt ? <Tag tone="gold">Opened</Tag> : <Tag>Not opened yet</Tag>}</p>
                  <p className="text-muted">{r.title}, {many(r.tree.reduce((n, g) => n + g.categories.length, 0), "category", "categories")}. Made {longDate(r.createdAt)}, good until {longDate(r.expiresAt)}.</p>
                </div>
                <ConfirmButton size="sm" look="quiet" title={`Delete the link for ${r.paper}?`} text="The page behind it is gone at once." confirm="Delete it" action={dropReadyAction.bind(null, r.id)}>Delete</ConfirmButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
