import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { DownloadLink, Field, Notice, Scroll } from "@/components/ui";
import { moment } from "@/lib/dates";
import { listPublications } from "@/server/services/ballots";
import { recentAudit } from "@/server/services/workspaces";
import { requireContext } from "@/server/session";
import { deleteWorkspaceAction, eraseVoterAction } from "../../../actions";

export const metadata: Metadata = { title: "Data" };

export default async function DataPage() {
  const { workspace, role } = await requireContext();
  if (role === "seller") return <Notice>Only owners and editors can open this page.</Notice>;
  const [log, papers] = await Promise.all([recentAudit(workspace.id), listPublications(workspace.id)]);
  const zone = papers[0]?.timezone ?? "UTC";
  return (
    <>
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="text-xl">Erase a voter</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">For readers who ask you to delete their data. The address goes from all your ballots at once. The vote stays as a number without a person. A one-way mark keeps the same mailbox from voting twice until the count is finished, and then goes too.</p>
        <ActionForm clear action={async (previous, d) => { "use server"; const r = await eraseVoterAction(previous, d); return r.ok ? { ok: true } : r; }} done="Done. If the address had voted, it is gone now." className="grid max-w-lg gap-4">
          <Field id="email" label="Email address of the voter"><input id="email" name="email" type="email" className="field" required maxLength={254} autoComplete="off" /></Field>
          <Submit look="plain" className="w-fit" busy="Erasing">Erase the address</Submit>
        </ActionForm>
      </section>
      {role === "owner" && (
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="text-xl">Take everything with you</h2>
          <p className="mt-1 mb-4 max-w-prose text-muted">One file with your papers, ballots, results, public records, businesses, orders and the readers who asked for your newsletter.</p>
          <DownloadLink size="md" href="/app/export/account">Download the account</DownloadLink>
        </section>
      )}
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="text-xl">Last 50 changes</h2>
        <p className="mt-1 text-muted">What people on this account did in the settings. Changes to a ballot are on its public count page.</p>
        {log.length ? (
          <Scroll label="Last changes" className="mt-3">
            <table className="w-full min-w-lg text-sm">
              <thead className="sr-only"><tr><th>When</th><th>Who</th><th>What</th></tr></thead>
              <tbody>{log.map((l) => <tr key={l.id} className="border-b border-line"><td className="cell w-56 pl-0 whitespace-nowrap text-muted">{moment(l.createdAt, zone)}</td><td className="cell w-40">{l.actor}</td><td className="cell">{l.action}{l.detail && <span className="text-muted">: {l.detail}</span>}</td></tr>)}</tbody>
            </table>
          </Scroll>
        ) : <p className="mt-3 text-muted">Nothing yet.</p>}
      </section>
      {role === "owner" && (
        <section className="border-t-[3px] border-red pt-5">
          <h2 className="text-xl">Delete the whole account</h2>
          <p className="mt-1 mb-5 max-w-prose text-muted">All papers, ballots, voters and results go at once and cannot come back. Links to your ballots then say &ldquo;Removed by the publisher&rdquo; with the date. <a className="link" href="/app/export/account" download>Download the account</a> first.</p>
          <ActionForm action={deleteWorkspaceAction} className="grid max-w-lg gap-4"><Field id="confirm" label={`Type ${workspace.name} to confirm`}><input id="confirm" name="name" className="field" autoComplete="off" required /></Field><Submit look="danger" className="w-fit" busy="Deleting">Delete everything</Submit></ActionForm>
        </section>
      )}
    </>
  );
}
