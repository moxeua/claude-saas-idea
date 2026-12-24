"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveTreeAction } from "@/app/app/desk-actions";
import { nameKey } from "@/lib/names";
import { SETS, type SetId } from "@/lib/ready";
import { many } from "@/lib/words";
import type { TreeGroup } from "@/server/services/ballots";
import { useAction } from "../forms";
import { Paste } from "./paste";
import { Button, Notice, Spinner } from "../ui";

type Name = { id?: string; name: string };
type Cat = { key: string; id?: string; name: string; nominees: Name[] };
type Group = { key: string; id?: string; name: string; categories: Cat[] };
let serial = 0;
const key = () => `k${serial++}`;
const withKeys = (tree: TreeGroup[]): Group[] => tree.map((g) => ({ ...g, key: g.id ?? key(), categories: g.categories.map((c) => ({ ...c, key: c.id ?? key() })) }));
const bare = (tree: Group[]): TreeGroup[] => tree.map((g) => ({ id: g.id, name: g.name.trim(), categories: g.categories.filter((c) => c.name.trim()).map((c) => ({ id: c.id, name: c.name.trim(), nominees: c.nominees })) })).filter((g) => g.name || g.categories.length).map((g) => ({ ...g, name: g.name || "Other" }));
const count = (tree: Group[]) => ({ categories: tree.reduce((n, g) => n + g.categories.length, 0), names: tree.reduce((n, g) => n + g.categories.reduce((m, c) => m + c.nominees.length, 0), 0) });

/** Keeps what we know about a name when only its spelling changed. */
function readNames(text: string, old: Name[]): Name[] {
  const lines = text.split("\n").map((x) => x.trim().slice(0, 100)).filter(Boolean);
  const free = new Map(old.map((o) => [nameKey(o.name), o]));
  const out: Name[] = lines.map((name) => { const same = free.get(nameKey(name)); if (same) free.delete(nameKey(name)); return { id: same?.id, name }; });
  return out;
}

export function Categories({ id, tree, locked, nominations, paste }: { id: string; tree: TreeGroup[]; locked: boolean; nominations: boolean; paste: boolean }) {
  const [groups, setGroups] = useState<Group[]>(() => withKeys(tree));
  const [open, setOpen] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [adding, setAdding] = useState<"paste" | "ready" | null>(paste ? "paste" : null);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const router = useRouter();
  const n = count(groups);
  useEffect(() => {
    if (!changed) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [changed]);
  const change = (next: Group[]) => { setGroups(next); setChanged(true); setSaved(false); };
  const group = (k: string, f: (g: Group) => Group | null) => change(groups.flatMap((g) => (g.key === k ? (f(g) ?? []) : g)));
  const cat = (gk: string, ck: string, f: (c: Cat) => Cat | null) => group(gk, (g) => ({ ...g, categories: g.categories.flatMap((c) => (c.key === ck ? (f(c) ?? []) : c)) }));
  const save = () => run(() => saveTreeAction(id, bare(groups)), () => { setChanged(false); setSaved(true); router.refresh(); });
  // After saving, new rows have their own ids. Taking the server's list keeps the next save from adding them twice.
  const [before, setBefore] = useState(tree);
  if (before !== tree) { setBefore(tree); if (!changed) setGroups(withKeys(tree)); }

  if (locked)
    return (
      <div className="grid gap-6">
        <Notice>Readers have started, so categories stay as they are. Names can still be tidied up.</Notice>
        {groups.map((g) => <section key={g.key}><h2 className="mb-2 border-b-[3px] border-ink pb-1 text-xl">{g.name}</h2><ul className="gap-x-10 sm:columns-2 lg:columns-3">{g.categories.map((c) => <li key={c.key} className="flex justify-between gap-4 border-b border-line py-1.5"><span>{c.name}</span><span className="text-sm text-muted tabular-nums">{c.nominees.length || ""}</span></li>)}</ul></section>)}
      </div>
    );
  return (
    <div className="grid gap-8 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p className="max-w-prose text-muted">{n.categories ? `${many(n.categories, "category", "categories")}${n.names ? `, ${many(n.names, "name")}` : ""}. ` : ""}{nominations ? "Names are optional. Readers can nominate." : "Each category needs at least two names, because readers cannot nominate on this ballot."}</p>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" look="plain" aria-expanded={adding === "paste"} onClick={() => setAdding(adding === "paste" ? null : "paste")}>Paste a list</Button>
          <Button size="sm" look="plain" aria-expanded={adding === "ready"} onClick={() => setAdding(adding === "ready" ? null : "ready")}>Add a ready list</Button>
        </span>
      </div>
      {adding === "paste" && <Paste has={n.categories > 0} use={(more, replace) => { change(replace ? withKeys(more) : [...groups, ...withKeys(more)]); setAdding(null); }} close={() => setAdding(null)} />}
      {adding === "ready" && (
        <section className="border-t-[3px] border-blue bg-field px-5 py-5">
          <h2 className="text-lg">Ready lists</h2>
          <ul className="mt-2">{Object.entries(SETS).map(([k, s]) => <li key={k} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2 last:border-0"><span><b>{s.name}</b> <span className="text-muted">{s.text}</span></span><Button size="sm" look="plain" onClick={() => { const have = new Set(groups.flatMap((g) => g.categories.map((c) => c.name.toLowerCase()))); change([...groups, ...withKeys(SETS[k as SetId].groups.map((g) => ({ name: g.group, categories: g.categories.filter((c) => !have.has(c.toLowerCase())).map((name) => ({ name, nominees: [] })) })).filter((g) => g.categories.length))]); setAdding(null); }}>Add it</Button></li>)}</ul>
          <p className="mt-3 text-sm text-muted">Categories you already have are left out.</p>
        </section>
      )}
      {groups.map((g, gi) => (
        <section key={g.key} aria-label={g.name || "New group"}>
          <div className="flex flex-wrap items-center gap-2 border-b-[3px] border-ink pb-2">
            <input aria-label="Name of the group" className="min-h-11 min-w-0 flex-1 basis-56 rounded border border-transparent bg-transparent px-2 font-head text-xl font-bold hover:border-line focus:border-edge" value={g.name} maxLength={80} placeholder="Name of the group" onChange={(e) => group(g.key, (x) => ({ ...x, name: e.target.value }))} />
            <Mover label={g.name || "group"} up={gi > 0} down={gi < groups.length - 1} move={(d) => { const next = [...groups]; const [x] = next.splice(gi, 1); next.splice(gi + d, 0, x!); change(next); }} />
            <Button size="sm" look="quiet" onClick={() => group(g.key, () => null)}>Remove group</Button>
          </div>
          <ul>
            {g.categories.map((c, ci) => (
              <li key={c.key} className="border-b border-line">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
                  <input aria-label="Category" className="min-h-11 min-w-0 flex-1 basis-32 rounded border border-transparent bg-transparent px-2 hover:border-line focus:border-edge" value={c.name} maxLength={100} placeholder="Name of the category" onChange={(e) => cat(g.key, c.key, (x) => ({ ...x, name: e.target.value }))} autoFocus={c.name === "" && open === c.key} />
                  <Button size="sm" look="quiet" aria-expanded={open === `${c.key}:names`} onClick={() => setOpen(open === `${c.key}:names` ? null : `${c.key}:names`)}>{c.nominees.length ? many(c.nominees.length, "name") : "Add names"}</Button>
                  <Mover label={c.name || "category"} up={ci > 0 || gi > 0} down={ci < g.categories.length - 1 || gi < groups.length - 1} move={(d) => {
                    const next = groups.map((x) => ({ ...x, categories: [...x.categories] }));
                    next[gi]!.categories.splice(ci, 1);
                    const to = ci + d;
                    if (to < 0) next[gi - 1]!.categories.push(c); else if (to >= g.categories.length) next[gi + 1]!.categories.unshift(c); else next[gi]!.categories.splice(to, 0, c);
                    change(next);
                  }} />
                  <button type="button" className="inline-flex size-9 items-center justify-center rounded text-lg text-muted hover:bg-red-wash hover:text-red-ink" aria-label={`Remove ${c.name || "category"}`} onClick={() => cat(g.key, c.key, () => null)}>×</button>
                </div>
                {open === `${c.key}:names` && (
                  <div className="px-2 pt-1 pb-4">
                    <label className="text-sm text-muted" htmlFor={`${c.key}-names`}>One name per line</label>
                    <textarea id={`${c.key}-names`} className="field mt-1" rows={Math.max(4, Math.min(14, c.nominees.length + 1))} defaultValue={c.nominees.map((x) => x.name).join("\n")} onChange={(e) => { const text = e.target.value; cat(g.key, c.key, (x) => ({ ...x, nominees: readNames(text, x.nominees) })); }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Button size="sm" look="quiet" className="mt-2" onClick={() => { const k = key(); setOpen(k); group(g.key, (x) => ({ ...x, categories: [...x.categories, { key: k, name: "", nominees: [] }] })); }}>Add a category</Button>
        </section>
      ))}
      <div><Button look="plain" onClick={() => change([...groups, { key: key(), name: "", categories: [{ key: key(), name: "", nominees: [] }] }])}>Add a group</Button></div>
      {(changed || error || saved) && (
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-4 border-t-[3px] border-blue bg-paper px-4 py-3 shadow-lift sm:mx-0" role="status">
          {changed && <Button disabled={pending} onClick={save}>{pending && <Spinner />}Save {many(n.categories, "category", "categories")}</Button>}
          {changed && !error && <span className="text-sm text-muted">Not saved yet</span>}
          {error && <span className="text-sm font-semibold text-red-ink">{error}</span>}
          {saved && !changed && <span className="font-semibold">Saved.</span>}
        </div>
      )}
    </div>
  );
}

function Mover({ label, up, down, move }: { label: string; up: boolean; down: boolean; move: (by: 1 | -1) => void }) {
  const look = "inline-flex size-9 items-center justify-center rounded text-muted hover:bg-field hover:text-ink disabled:opacity-30";
  return (
    <span className="inline-flex">
      <button type="button" className={look} disabled={!up} aria-label={`Move ${label} up`} onClick={() => move(-1)}><svg viewBox="0 0 12 12" className="size-3" aria-hidden="true"><path d="m2 8 4-4.500L10 8" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>
      <button type="button" className={look} disabled={!down} aria-label={`Move ${label} down`} onClick={() => move(1)}><svg viewBox="0 0 12 12" className="size-3" aria-hidden="true"><path d="m2 4 4 4.500L10 4" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>
    </span>
  );
}
