import type { Metadata } from "next";
import Link from "next/link";
import { ErasePerson } from "@/components/app/erase-person";
import { PageTitle, Scroll, Sheet } from "@/components/ui";
import { recentAudit } from "@/server/services/workspaces";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Data and history" };

export default async function DataPage() {
  const { workspace, role } = await requireContext();
  const log = await recentAudit(workspace.id);
  return (
    <>
      <PageTitle lead={<>Lead details are removed {workspace.retentionDays} days after a check. <Link className="link" href="/app/settings">Change this</Link></>}>Data and history</PageTitle>
      <Sheet>
        <h2 className="text-lg">Erase a person</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">For requests from people who want their data deleted. Removes the details of every lead with this email address from this workspace.</p>
        {role === "member" ? <p>Ask an owner or admin of the workspace to do this.</p> : <ErasePerson />}
      </Sheet>
      <Sheet>
        <h2 className="text-lg">Last 50 changes</h2>
        <Scroll label="Last changes" className="mt-3">
          <table className="w-full min-w-lg text-sm">
            <thead className="sr-only">
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>What</th>
              </tr>
            </thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.id} className="border-b border-line">
                  <td className="cell w-44 pl-0 whitespace-nowrap text-muted">{l.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC</td>
                  <td className="cell w-40">{l.actor}</td>
                  <td className="cell">
                    {l.action}
                    {l.detail && <span className="text-muted">: {l.detail}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
        {!log.length && <p className="text-muted">Nothing yet.</p>}
      </Sheet>
    </>
  );
}
