"use client";
import { useState } from "react";
import { createKeyAction, revokeKeyAction } from "@/app/app/actions";
import { ConfirmButton, CopyField, useAction } from "../forms";
import { Button, Notice, Spinner } from "../ui";

export function ApiKeys({ keys, canCreate, canEdit }: { keys: { id: string; name: string; prefix: string; created: string; used: string | null }[]; canCreate: boolean; canEdit: boolean }) {
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const { pending, error, run } = useAction();
  return (
    <div className="grid gap-5">
      {fresh && (
        <Notice kind="done" live title="Copy the key now">
          <p className="mb-2">It is shown only once.</p>
          <CopyField label="New API key" value={fresh} />
        </Notice>
      )}
      {keys.length ? (
        <ul>
          {keys.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
              <div>
                <p className="font-semibold">{k.name}</p>
                <p className="text-sm text-muted">
                  <span className="font-mono">{k.prefix}…</span> made {k.created}, {k.used ? `last used ${k.used}` : "never used"}
                </p>
              </div>
              {canEdit && (
                <ConfirmButton look="quiet" size="sm" title={`Remove the key ${k.name}?`} text="Systems that use it stop working at once." confirm="Remove key" action={() => revokeKeyAction(k.id)}>
                  Remove
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No keys yet.</p>
      )}
      {canCreate && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createKeyAction(name), (r) => {
              setFresh(r.data);
              setName("");
            });
          }}
        >
          <label className="grid min-w-0 flex-1 basis-56 gap-1.5">
            <span className="font-semibold">What is the key for?</span>
            <input className="field" value={name} maxLength={60} required placeholder="CRM export" onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}
            Create key
          </Button>
        </form>
      )}
      {error && <Notice kind="problem" live>{error}</Notice>}
    </div>
  );
}
