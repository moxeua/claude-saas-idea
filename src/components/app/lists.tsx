"use client";
import { useState } from "react";
import { deleteListAction, saveListAction } from "@/app/app/actions";
import { listSize, packList } from "@/engine/lists";
import type { MatchList } from "@/engine/types";
import { ConfirmButton, useAction } from "../forms";
import { ListInput } from "../leads/list-input";
import { Button, Field, Spinner } from "../ui";

export interface ListRow {
  id: string;
  name: string;
  kind: "accounts" | "exclusion";
  entries: number;
  updated: string;
}

/** Saved lists with a way to add, replace and remove. */
export function ListManager({ lists, target, addLabel, single, intro }: { lists: ListRow[]; target: { kind: "accounts" | "exclusion"; clientId?: string; campaignId?: string }; addLabel: string; single?: boolean; intro?: string }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      {lists.map((l) =>
        editing === l.id ? (
          <Editor key={l.id} target={target} name={l.name} replaceId={l.id} onClose={() => setEditing(null)} />
        ) : (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 border border-line px-4 py-2.5">
            <div>
              <p className="font-semibold">{l.name}</p>
              <p className="text-sm text-muted">
                {l.entries.toLocaleString("en-US")} {l.entries === 1 ? "entry" : "entries"}, saved {l.updated}
              </p>
            </div>
            <div className="flex gap-1">
              <Button look="quiet" size="sm" onClick={() => setEditing(l.id)}>
                Replace
              </Button>
              <ConfirmButton look="quiet" size="sm" title={`Remove ${l.name}?`} text="Files checked from now on will not use this list. Earlier results stay as they are." confirm="Remove list" action={() => deleteListAction(l.id)}>
                Remove
              </ConfirmButton>
            </div>
          </div>
        ),
      )}
      {!lists.length && editing !== "new" && intro && <p className="text-sm text-muted">{intro}</p>}
      {editing === "new" ? (
        <Editor target={target} name={target.kind === "accounts" ? "Target accounts" : ""} onClose={() => setEditing(null)} />
      ) : (
        !(single && lists.length) && (
          <Button look="plain" size="sm" className="w-fit" onClick={() => setEditing("new")}>
            {addLabel}
          </Button>
        )
      )}
    </div>
  );
}

function Editor({ target, name: start, replaceId, onClose }: { target: { kind: "accounts" | "exclusion"; clientId?: string; campaignId?: string }; name: string; replaceId?: string; onClose: () => void }) {
  const [name, setName] = useState(start);
  const [list, setList] = useState<MatchList | null>(null);
  const { pending, error, run } = useAction();
  return (
    <div className="grid gap-4 border border-edge bg-wash p-4">
      <Field id={`list-name-${replaceId ?? "new"}`} label="Name">
        <input id={`list-name-${replaceId ?? "new"}`} className="field max-w-md" value={name} maxLength={80} placeholder={target.kind === "accounts" ? "Target accounts" : "Customers, competitors or opt-outs"} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid gap-1.5">
        <p className="font-semibold">{replaceId ? "New entries" : "Entries"}</p>
        {replaceId && <p className="-mt-1 text-sm text-muted">These replace the whole list.</p>}
        <ListInput label="Entries" name={name} value={list} onChange={setList} placeholder={target.kind === "accounts" ? "Company names or websites, one per line" : "Companies, websites or email addresses, one per line"} />
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-pink-ink">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!list || !name.trim() || pending || listSize(list) === 0} onClick={() => list && run(() => saveListAction(target, name, packList(list), replaceId), onClose)}>
          {pending && <Spinner />}
          Save list
        </Button>
        <Button size="sm" look="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
