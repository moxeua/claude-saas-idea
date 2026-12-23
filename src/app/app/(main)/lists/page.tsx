import type { Metadata } from "next";
import { ListManager } from "@/components/app/lists";
import { PageTitle, Sheet } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { listsFor } from "@/server/services/campaigns";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Lists" };

export default async function ListsPage() {
  const { workspace } = await requireContext();
  const lists = await listsFor(workspace.id, {});
  return (
    <>
      <PageTitle lead="Do-not-send lists for all clients, such as people who opted out. Lists for one client or one campaign are on the page of that client or campaign.">Shared lists</PageTitle>
      <Sheet>
        <ListManager addLabel="Add a do-not-send list" target={{ kind: "exclusion" }} intro="No shared lists yet." lists={lists.map((l) => ({ id: l.id, name: l.name, kind: l.kind, entries: l.entries, updated: longDate(l.updatedAt) }))} />
      </Sheet>
      <Sheet>
        <h2 className="text-lg">What an entry does</h2>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-[12rem_minmax(0,1fr)]">
          <dt className="font-semibold">Email address</dt>
          <dd className="text-muted">Stops that person.</dd>
          <dt className="font-semibold">Website, such as acme.com</dt>
          <dd className="text-muted">Stops everyone with an address or website on that domain, including mail.acme.com.</dd>
          <dt className="font-semibold">Company name</dt>
          <dd className="text-muted">Stops leads with that company name. Endings such as Inc, Ltd and GmbH make no difference.</dd>
        </dl>
      </Sheet>
    </>
  );
}
