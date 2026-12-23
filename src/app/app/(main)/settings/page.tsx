import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { Field, Notice, PageTitle, Sheet } from "@/components/ui";
import { CURRENCIES } from "@/lib/plans";
import { requireContext } from "@/server/session";
import { deleteWorkspaceAction, saveWorkspaceAction } from "../../actions";

export const metadata: Metadata = { title: "Workspace settings" };

export default async function WorkspaceSettingsPage() {
  const { workspace: w, role } = await requireContext();
  const locked = role === "member";
  return (
    <>
      <PageTitle>Workspace</PageTitle>
      {locked && <Notice>Only owners and admins can change these settings.</Notice>}
      <Sheet>
        <ActionForm action={saveWorkspaceAction} done="Saved.">
          <Field id="name" label="Name" hint="Your clients see this name on deliveries.">
            <input id="name" name="name" className="field max-w-md" defaultValue={w.name} required maxLength={80} disabled={locked} aria-describedby="name-hint" />
          </Field>
          <Field id="currency" label="Currency for new campaigns">
            <select id="currency" name="currency" className="field max-w-40" defaultValue={w.currency} disabled={locked}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field id="retentionDays" label="Keep lead details for (days)" hint="Between 7 and 365 days after a file is checked. Then names, addresses and answers are removed. Counts, reasons and one-way codes for finding duplicates stay.">
            <input id="retentionDays" name="retentionDays" type="number" min={7} max={365} className="field max-w-40" defaultValue={w.retentionDays} required disabled={locked} aria-describedby="retentionDays-hint" />
          </Field>
          {!locked && <Submit className="w-fit">Save</Submit>}
        </ActionForm>
      </Sheet>
      {role === "owner" && (
        <Sheet>
          <h2 className="text-lg">Delete this workspace</h2>
          <p className="mt-1 mb-5 max-w-prose text-muted">Deletes all clients, campaigns, leads, deliveries and refusals at once. Client links stop working. This cannot be undone. Download the statements you need first.</p>
          <ActionForm action={deleteWorkspaceAction} className="grid gap-4">
            <Field id="confirm" label={`Type ${w.name} to confirm`}>
              <input id="confirm" name="name" className="field max-w-md" autoComplete="off" required />
            </Field>
            <Submit look="danger" className="w-fit" busy="Deleting">
              Delete workspace
            </Submit>
          </ActionForm>
        </Sheet>
      )}
    </>
  );
}
