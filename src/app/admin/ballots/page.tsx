import Link from "next/link";
import { ActionButton, ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { PageTitle, Tag } from "@/components/ui";
import { REMOVE_REASONS } from "@/lib/ballot";
import { longDate } from "@/lib/dates";
import { publicBallotsForAdmin, reportsForAdmin } from "@/server/services/admin";
import { REPORT_KINDS } from "@/server/services/names";
import { requireAdmin } from "@/server/session";
import { removeEntryAction, takeDownAction } from "../actions";

export default async function AdminBallotsPage() {
  await requireAdmin();
  const [ballots, reports] = [await publicBallotsForAdmin(), await reportsForAdmin()];
  return (
    <>
      <PageTitle lead="For the rare case that something has to go. Every step here goes on the public record of the ballot as “Fairest”.">Ballots and reports</PageTitle>
      <section>
        <h2 className="mb-3 text-xl">Reports about names</h2>
        {reports.length ? (
          <ul className="border-t-[3px] border-gold">
            {reports.map(({ r, ...x }) => (
              <li key={r.id} className="grid gap-x-8 gap-y-3 border-b border-line py-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <p className="flex flex-wrap items-center gap-2"><Tag tone={r.status === "open" ? "gold" : "grey"}>{r.status === "open" ? "Open" : "Closed by the publisher"}</Tag><b>{x.entry ?? "A name"}</b> on <Link className="link" href={`/${x.paperSlug}/${x.slug}`}>{x.title}</Link></p>
                  <p className="mt-1">{REPORT_KINDS[r.kind]}</p>
                  <p className="mt-1 max-w-prose whitespace-pre-line text-muted">{r.message}</p>
                  <p className="mt-1 text-sm text-muted">{longDate(r.createdAt)}, <a className="link" href={`mailto:${r.email}`}>{r.email}</a></p>
                </div>
                {r.nomineeId && (
                  <ActionForm action={removeEntryAction.bind(null, r.ballotId, r.nomineeId)} done="Taken off." className="flex flex-wrap items-start gap-2">
                    <select name="reason" aria-label="Reason" className="field w-56" required defaultValue=""><option value="" disabled>Take it off because</option>{Object.entries(REMOVE_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    <Submit size="sm" look="danger" className="min-h-11">Take off</Submit>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="border-t border-line py-4 text-muted">No reports.</p>}
      </section>
      <section>
        <h2 className="mb-3 text-xl">Public ballots</h2>
        {ballots.length ? (
          <ul className="border-t-[3px] border-ink">
            {ballots.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-3">
                <div className="min-w-0 flex-1 basis-72"><p><Link className="link font-semibold" href={`/${b.paperSlug}/${b.slug}`}>{b.title}</Link>{b.removedAt && <Tag tone="red" className="ml-2">Taken down</Tag>}</p><p className="text-sm text-muted">{b.paper}, account {b.account}. {b.winnersAt ? `Winners ${longDate(b.winnersAt)}` : b.voteUntil ? `Voting until ${longDate(b.voteUntil)}` : ""}</p></div>
                {b.removedAt ? <ActionButton size="sm" look="plain" action={takeDownAction.bind(null, b.id, false)}>Put it back</ActionButton> : <ConfirmButton size="sm" look="quiet" title={`Take ${b.title} down?`} text="Readers see that the page was taken down. The publisher still sees everything. The public record says that Fairest did it." confirm="Take it down" action={takeDownAction.bind(null, b.id, true)}>Take down</ConfirmButton>}
              </li>
            ))}
          </ul>
        ) : <p className="border-t border-line py-4 text-muted">Nothing public yet.</p>}
      </section>
    </>
  );
}
