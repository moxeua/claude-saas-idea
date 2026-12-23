import type { Metadata } from "next";
import Link from "next/link";
import { ApiKeys } from "@/components/app/api-keys";
import { LinkButton, Notice, PageTitle, Sheet } from "@/components/ui";
import { shortDate } from "@/lib/dates";
import { listApiKeys } from "@/server/services/workspaces";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "API" };

export default async function ApiPage() {
  const { workspace, role, plan } = await requireContext();
  const keys = await listApiKeys(workspace.id);
  return (
    <>
      <PageTitle lead={<>Check leads from your own system, as they come in. <Link className="link" href="/docs/api">Read the documentation</Link></>}>API</PageTitle>
      {!plan.plan.api && (
        <Notice action={<LinkButton size="sm" href="/app/settings/billing">See plans</LinkButton>}>
          The API is part of the Team and Network plans.{keys.length ? " Your keys stay here and work again after an upgrade." : ""}
        </Notice>
      )}
      {(plan.plan.api || keys.length > 0) && (
        <Sheet>
          <ApiKeys canEdit={role !== "member"} canCreate={plan.plan.api && role !== "member"} keys={keys.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, created: shortDate(k.createdAt), used: k.lastUsedAt ? shortDate(k.lastUsedAt) : null }))} />
        </Sheet>
      )}
    </>
  );
}
