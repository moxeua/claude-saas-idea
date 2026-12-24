"use client";
import { useRef, useState } from "react";
import { addNameAction, approveNamesAction, mergeNamesAction, moveNameAction, removeNameAction, renameNameAction, restoreNameAction } from "@/app/app/desk-actions";
import { REMOVE_REASONS } from "@/lib/ballot";
import { many } from "@/lib/words";
import type { NameCategory, NameRow } from "@/server/services/names";
import { Dialog, useAction } from "../forms";
import { Button, cx, Field, Notice, Spinner, Tag } from "../ui";

type Props = { id: string; categories: NameCategory[]; /** Before voting opens, names can still be changed. */ early: boolean; canRemove: boolean; /** Until the count is finished. */ canSpell: boolean; nominated: boolean };

/** All names, category by category. What waits for a yes stands first. */
export function Names({ id, categories, early, canRemove, canSpell, nominated }: Props) {
  const [only, setOnly] = useState<"all" | "waiting" | "alike">("all");
  const [find, setFind] = useState("");
  const waiting = categories.reduce((n, c) => n + c.names.filter((x) => x.status === "proposed").length, 0);
  const alike = early ? categories.reduce((n, c) => n + c.alike.length, 0) : 0;
  const shown = categories.filter((c) => (only === "waiting" ? c.names.some((n) => n.status === "proposed") : only === "alike" ? c.alike.length : true)).filter((c) => !find || c.name.toLowerCase().includes(find.toLowerCase()) || c.names.some((n) => n.name.toLowerCase().includes(find.toLowerCase())));
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" className="field max-w-72" placeholder="Find a name or category" aria-label="Find a name or category" value={find} onChange={(e) => setFind(e.target.value)} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {([["all", `All ${categories.length} categories`], ...(waiting ? [["waiting", `${many(waiting, "new name")} to approve`]] : []), ...(alike ? [["alike", `${many(alike, "pair")} that look the same`]] : [])] as ["all" | "waiting" | "alike", string][]).map(([k, label]) => <Button key={k} size="sm" look={only === k ? "primary" : "plain"} aria-pressed={only === k} onClick={() => setOnly(k)}>{label}</Button>)}
        </div>
      </div>
      {shown.map((c) => <Category key={c.id} id={id} c={c} all={categories} early={early} canRemove={canRemove} canSpell={canSpell} nominated={nominated} />)}
      {!shown.length && <p className="text-muted">Nothing matches.</p>}
    </div>
  );
}

function Category({ id, c, all, early, canRemove, canSpell, nominated }: { c: NameCategory; all: NameCategory[] } & Omit<Props, "categories">) {
  const { pending, error, run } = useAction();
  const [adding, setAdding] = useState("");
  const [work, setWork] = useState<{ kind: "change" | "remove"; n: NameRow } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  /** So many nominations would be lost with a move, and to which category it goes. */
  const [ask, setAsk] = useState<{ to: string; lost: number } | null>(null);
  const start = (kind: "change" | "remove", n: NameRow) => { setAsk(null); setWork({ kind, n }); dialog.current?.showModal(); };
  const fresh = c.names.filter((n) => n.status === "proposed");
  const live = c.names.filter((n) => n.status !== "removed");
  const gone = c.names.filter((n) => n.status === "removed");
  const by = new Map(c.names.map((n) => [n.id, n]));
  return (
    <section aria-label={c.name}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b-[3px] border-ink pb-1.5">
        <h2 className="text-lg">{c.name} <span className="font-sans text-sm font-normal text-muted">{c.group}</span></h2>
        {early && fresh.length > 1 && <Button size="sm" look="quiet" disabled={pending} onClick={() => run(() => approveNamesAction(id, fresh.map((n) => n.id)))}>Approve all {fresh.length}</Button>}
      </div>
      {error && <Notice kind="problem" live>{error}</Notice>}
      {early && c.alike.map(([a, b]) => {
        const [x, y] = [by.get(a)!, by.get(b)!];
        // The one with more nominations keeps its spelling, unless only the other is approved.
        const keep = x.status === y.status ? (x.nominations >= y.nominations ? x : y) : x.status === "approved" ? x : y;
        const drop = keep === x ? y : x;
        return <div key={a + b} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-gold-wash px-3 py-2 text-sm"><span>Is <b>{drop.name}</b> the same as <b>{keep.name}</b>?</span><Button size="sm" look="plain" disabled={pending} onClick={() => run(() => mergeNamesAction(id, keep.id, [drop.id]))}>Merge into {keep.name}</Button></div>;
      })}
      <ul>
        {live.map((n) => (
          <li key={n.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-1.5 pl-1">
            <span className={cx("min-w-0 flex-1 basis-44", n.status === "proposed" && "font-semibold")}>{n.name}{n.shop && <Tag tone="blue" className="ml-2">Has a page</Tag>}</span>
            {nominated && <span className="text-sm text-muted tabular-nums">{n.nominations ? many(n.nominations, "nomination") : n.source === "staff" ? "added by you" : n.source === "last_year" ? "from last year" : ""}</span>}
            <span className="flex">
              {n.status === "proposed" && early && <Button size="sm" look="plain" disabled={pending} onClick={() => run(() => approveNamesAction(id, [n.id]))}>Approve</Button>}
              {canSpell && <Button size="sm" look="quiet" aria-label={`${early ? "Change" : "Spelling of"} ${n.name}`} onClick={() => start("change", n)}>{early ? "Change" : "Spelling"}</Button>}
              {canRemove && <Button size="sm" look="quiet" aria-label={`Take off ${n.name}`} onClick={() => start("remove", n)}>Take off</Button>}
            </span>
          </li>
        ))}
        {!live.length && <li className="border-b border-line py-2 pl-1 text-muted">No names yet.</li>}
      </ul>
      {early && (
        <form className="mt-2 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); if (adding.trim()) run(() => addNameAction(id, c.id, adding), () => setAdding("")); }}>
          <input className="field min-h-9 py-1.5" aria-label={`Add a name to ${c.name}`} placeholder="Add a name" value={adding} maxLength={100} onChange={(e) => setAdding(e.target.value)} />
          <Button type="submit" size="sm" look="plain" disabled={pending}>Add</Button>
        </form>
      )}
      {gone.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="link w-fit">{many(gone.length, "name")} taken off</summary>
          <ul className="mt-1">{gone.map((n) => <li key={n.id} className="flex flex-wrap items-center gap-3 border-b border-line py-1"><span className="min-w-0 flex-1">{n.name} <span className="text-muted">{n.removedReason ? REMOVE_REASONS[n.removedReason] : "Did not go on to the vote"}</span></span>{n.removedBy === "fairest" && <span className="text-muted">by Fairest</span>}{canRemove && n.removedBy !== "fairest" && <Button size="sm" look="quiet" disabled={pending} onClick={() => run(() => restoreNameAction(id, n.id))}>Put it back</Button>}</li>)}</ul>
        </details>
      )}
      <Dialog ref={dialog} title={work?.kind === "remove" ? `Take ${work.n.name} off?` : `Change ${work?.n.name ?? ""}`}>
        {work?.kind === "remove" && (
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason")); run(() => removeNameAction(id, work.n.id, reason), () => dialog.current?.close()); }}>
            <p>{early ? "The reason goes on the public record without the name." : "The reason goes on the public record now, without the name. After the count, its votes stand on the count page on a line of their own, together with those of all other names that were taken off."}</p>
            <Field id={`reason-${c.id}`} label="Reason"><select id={`reason-${c.id}`} name="reason" className="field" required defaultValue=""><option value="" disabled>Choose one</option>{Object.entries(REMOVE_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            {error && <Notice kind="problem" live>{error}</Notice>}
            <div className="flex gap-3"><Button type="submit" look="danger" disabled={pending}>{pending && <Spinner />}Take it off</Button><Button look="quiet" onClick={() => dialog.current?.close()}>Keep it</Button></div>
          </form>
        )}
        {work?.kind === "change" && (
          <div className="grid gap-6">
            <form key={work.n.id} className="grid gap-3" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("name")); run(() => renameNameAction(id, work.n.id, name), () => dialog.current?.close()); }}>
              <Field id={`name-${c.id}`} label="Spelling" hint={early ? undefined : "Only small corrections of the name as it was when voting opened. The count page shows both spellings."}><input id={`name-${c.id}`} name="name" className="field" defaultValue={work.n.name} maxLength={100} required /></Field>
              <Button type="submit" className="w-fit" disabled={pending}>Save the spelling</Button>
            </form>
            {early && live.length > 1 && (
              <form className="grid gap-3 border-t border-line pt-5" onSubmit={(e) => { e.preventDefault(); const into = String(new FormData(e.currentTarget).get("into")); run(() => mergeNamesAction(id, into, [work.n.id]), () => dialog.current?.close()); }}>
                <Field id={`into-${c.id}`} label="It is the same as" hint="Nominations are added together. A reader who named both counts once."><select id={`into-${c.id}`} name="into" className="field" required defaultValue=""><option value="" disabled>Choose a name</option>{live.filter((n) => n.id !== work.n.id).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></Field>
                <Button type="submit" look="plain" className="w-fit" disabled={pending}>Merge</Button>
              </form>
            )}
            {early && <form className="grid gap-3 border-t border-line pt-5" onSubmit={(e) => { e.preventDefault(); const to = String(new FormData(e.currentTarget).get("to")); run(() => moveNameAction(id, work.n.id, to, ask?.to === to), (r) => (r.data.lost ? setAsk({ to, lost: r.data.lost }) : dialog.current?.close())); }}>
              <Field id={`to-${c.id}`} label="It belongs in another category"><select id={`to-${c.id}`} name="to" className="field" required defaultValue="" onChange={() => setAsk(null)}><option value="" disabled>Choose a category</option>{all.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
              {ask && <Notice kind="warning" live>{ask.lost === 1 ? "One reader" : `${ask.lost} readers`} already named somebody else in {all.find((x) => x.id === ask.to)?.name}, and everybody has one name there. {ask.lost === 1 ? "That nomination" : "Those nominations"} for {work.n.name} would be lost. The other one stays.</Notice>}
              <Button type="submit" look="plain" className="w-fit" disabled={pending}>{ask ? "Move it anyway" : "Move"}</Button>
            </form>}
            {error && <Notice kind="problem" live>{error}</Notice>}
            <Button look="quiet" className="w-fit" onClick={() => dialog.current?.close()}>Close</Button>
          </div>
        )}
      </Dialog>
    </section>
  );
}
