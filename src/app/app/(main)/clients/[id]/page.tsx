import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientForm, DeleteClient } from "@/components/app/client-form";
import { ListManager } from "@/components/app/lists";
import { LinkButton, PageTitle, Sheet } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { withWorkspace } from "@/server/db/client";
import { campaignLedgers, listClients, listsFor } from "@/server/services/campaigns";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace, role } = await requireContext();
  const client = (await listClients(workspace.id)).find((c) => c.id === id);
  if (!client) notFound();
  const mine = (await withWorkspace(workspace.id, (tx) => campaignLedgers(tx))).filter((l) => l.client.id === id);
  const lists = (await listsFor(workspace.id, { clientId: id })).filter((l) => l.clientId === id);
  const questions = [...new Map(mine.flatMap((m) => m.campaign.spec.questions).map((q) => [q.id, q])).values()];
  return (
    <>
      <div>
        <Link href="/app/clients" className="link">
          Clients
        </Link>
        <PageTitle action={<LinkButton look="plain" href="/app/campaigns/new">New campaign</LinkButton>}>{client.name}</PageTitle>
      </div>
      {mine.length > 0 && (
        <Sheet>
          <h2 className="text-xl">Campaigns</h2>
          <ul className="mt-2">
            {mine.map(({ campaign: c, ledger: l }) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-2.5">
                <Link className="link font-semibold" href={`/app/campaigns/${c.id}`}>
                  {c.name}
                </Link>
                <span className="text-sm text-muted tabular-nums">
                  {l.accepted.toLocaleString("en-US")} accepted, {l.refused.toLocaleString("en-US")} refused{c.status === "finished" ? ", finished" : ""}
                </span>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      <ClientForm id={id} name={client.name} contacts={client.contactEmails} layout={client.layout} questions={questions.map((q) => ({ id: q.id, label: q.label }))} />
      <Sheet>
        <h2 className="text-xl">Do-not-send lists</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">The client&apos;s customers, competitors or opt-outs. Used in every campaign for this client.</p>
        <ListManager addLabel="Add a list" target={{ kind: "exclusion", clientId: id }} lists={lists.map((l) => ({ id: l.id, name: l.name, kind: l.kind, entries: l.entries, updated: longDate(l.updatedAt) }))} />
      </Sheet>
      {role !== "member" && (
        <Sheet>
          <h2 className="text-lg">Delete this client</h2>
          <p className="mt-1 mb-4 max-w-prose text-muted">Deletes the client with all campaigns, deliveries and refusals.</p>
          <DeleteClient id={id} name={client.name} />
        </Sheet>
      )}
    </>
  );
}
