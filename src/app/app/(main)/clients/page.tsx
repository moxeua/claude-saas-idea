import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, Field, PageTitle, Sheet } from "@/components/ui";
import { percent } from "@/lib/ledger";
import { withWorkspace } from "@/server/db/client";
import { campaignLedgers, listClients } from "@/server/services/campaigns";
import { requireContext } from "@/server/session";
import { createClientAction } from "../../actions";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage() {
  const { workspace } = await requireContext();
  const clients = await listClients(workspace.id);
  const ledgers = await withWorkspace(workspace.id, (tx) => campaignLedgers(tx));
  return (
    <>
      <PageTitle lead="The companies you deliver leads to. Each has its own column order, contacts and do-not-send lists.">Clients</PageTitle>
      {clients.length ? (
        <ul className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => {
            const mine = ledgers.filter((l) => l.client.id === c.id);
            const accepted = mine.reduce((s, l) => s + l.ledger.accepted, 0);
            const decided = accepted + mine.reduce((s, l) => s + l.ledger.refused, 0);
            return (
              <li key={c.id} className="relative bg-sheet p-5 hover:bg-wash">
                <h2 className="text-lg">
                  <Link href={`/app/clients/${c.id}`} className="after:absolute after:inset-0">
                    {c.name}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {mine.length} {mine.length === 1 ? "campaign" : "campaigns"}
                  {decided > 0 && `, takes ${percent(accepted / decided)} of leads`}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No clients yet">A client is added when you create a campaign for them. You can also add one here.</Empty>
      )}
      <Sheet className="max-w-xl">
        <ActionForm clear action={createClientAction} done="Client added." className="grid gap-4">
          <Field id="name" label="Add a client">
            <input id="name" name="name" className="field" maxLength={120} required placeholder="Client's name" />
          </Field>
          <Submit look="plain" className="w-fit">
            Add client
          </Submit>
        </ActionForm>
      </Sheet>
    </>
  );
}
