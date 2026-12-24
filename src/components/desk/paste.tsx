"use client";
import { useRef, useState } from "react";
import type { Imported, ImportedCategory, Unread } from "@/import/ballot";
import { linesFromDom } from "@/import/lines";
import { readPasted, type Pasted } from "@/import/pasted";
import type { BroughtGroup } from "@/lib/bring";
import { nameKey } from "@/lib/names";
import { many } from "@/lib/words";
import { Button, cx, Field, Notice } from "../ui";

const LONGEST = 100;
type Row = ImportedCategory & { key: number };

/** Last year's list from anywhere. It is read in the browser, shown and corrected before anything is kept. */
export function Paste({ has, use, close }: { has: boolean; use: (more: BroughtGroup[], replace: boolean) => void; close?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [pasted, setPasted] = useState<Pasted | null>(null);
  const [example, setExample] = useState("");
  const [names, setNames] = useState(true);
  const [read, setRead] = useState<Imported | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [unread, setUnread] = useState<Unread[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const show = (p: Pasted, like = "") => { const r = readPasted(p, like); setRead(r); setRows(r.categories.map((c, key) => ({ ...c, key }))); setUnread(r.unread); setOpen(null); };
  const take = (p: Pasted) => { setPasted(p); setExample(""); show(p); };
  const found = rows.reduce((n, c) => n + c.nominees.length, 0);
  const change = (key: number, more: Partial<Row>) => setRows((all) => all.map((c) => (c.key === key ? { ...c, ...more } : c)));
  const drop = (key: number) => { setRows((all) => all.filter((c) => c.key !== key)); setOpen(null); };
  /** Puts the names of one category into another one, for a list that writes one category in two ways. */
  const join = (from: Row, to: number) => { setRows((all) => all.filter((c) => c.key !== from.key).map((c) => (c.key === to ? { ...c, nominees: once([...c.nominees, ...from.nominees]) } : c))); setOpen(to); };
  const settle = (line: Unread) => setUnread((all) => all.filter((u) => u !== line));
  const addName = (line: Unread) => { setRows((all) => all.map((c) => (line.under.includes(c.name) ? { ...c, nominees: once([...c.nominees, line.text]) } : c))); settle(line); };
  const addCategory = (line: Unread) => { const key = Math.max(0, ...rows.map((c) => c.key)) + 1; setRows([...rows, { key, group: rows.at(-1)?.group ?? "", name: line.text.slice(0, LONGEST), nominees: [] }]); setOpen(key); settle(line); };
  const long = rows.find((c) => c.name.length > LONGEST || (names && c.nominees.some((n) => n.length > LONGEST)));
  const toTree = (): BroughtGroup[] => {
    const by = new Map<string, BroughtGroup>();
    for (const c of rows.filter((r) => r.name.trim())) {
      const name = c.group || "Categories";
      if (!by.has(name)) by.set(name, { name, categories: [] });
      by.get(name)!.categories.push({ name: c.name.trim(), nominees: names ? once(c.nominees).map((n) => ({ name: n })) : [] });
    }
    return [...by.values()];
  };
  const [likely, page] = [unread.filter((u) => !u.page), unread.filter((u) => u.page)];
  const line = (u: Unread) => (
    <li key={u.text} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-2 last:border-0">
      <span className="min-w-0 break-words">{u.text}</span>
      <span className="flex flex-wrap gap-2">
        {u.under.length > 0 && <Button size="sm" look="plain" onClick={() => addName(u)}>{u.under.length === 1 ? `Add to ${u.under[0]}` : `Add to its ${u.under.length} categories`}</Button>}
        <Button size="sm" look="quiet" onClick={() => addCategory(u)}>It is a category</Button>
      </span>
    </li>
  );
  return (
    <section className="grid gap-4 border-t-[3px] border-blue bg-field px-5 py-5">
      <div className="flex items-start justify-between gap-4"><h2 className="text-lg">Paste last year&rsquo;s list</h2>{close && <Button size="sm" look="quiet" onClick={close}>Close</Button>}</div>
      {!pasted && (
        <>
          <p className="max-w-prose">Open last year&rsquo;s winners on your website, or the document or spreadsheet. Select everything, copy it, and paste it here. Nothing is saved until you say so.</p>
          <div ref={box} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Paste the list here" tabIndex={0} className="field min-h-40 overflow-auto bg-paper whitespace-pre-wrap" onPaste={(e) => {
            e.preventDefault();
            const html = e.clipboardData.getData("text/html");
            take({ page: html ? linesFromDom(new DOMParser().parseFromString(html, "text/html").body) : [], text: e.clipboardData.getData("text/plain") });
          }} />
          <div><Button look="plain" onClick={() => { const text = box.current?.innerText.trim(); if (text) take({ page: [], text }); }}>Read it</Button></div>
        </>
      )}
      {read && pasted && (
        <>
          {rows.length ? (
            <p role="status"><b>We found {many(rows.length, "category", "categories")} and {found ? many(found, "name") : "no names"}.</b> Lists are written in many ways, so look through them. You can correct them here, or later.</p>
          ) : (
            <Notice kind="warning" title="We could not find categories in this text">Type one category below exactly as it stands in the text. Then we know what to look for.</Notice>
          )}
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); show(pasted, example); }}>
            <div className="min-w-0 flex-1 basis-64"><Field id="example" label="Not right? A category looks like this:"><input id="example" className="field" value={example} onChange={(e) => setExample(e.target.value)} placeholder="Best Burger" /></Field></div>
            <Button type="submit" look="plain">Read it again</Button>
            <Button look="quiet" onClick={() => { setPasted(null); setRead(null); setRows([]); setUnread([]); }}>Paste something else</Button>
          </form>
          {rows.length > 0 && (
            <>
              {likely.length > 0 && (
                <section aria-label="Lines we did not take" className="border-l-4 border-gold-deep bg-paper px-4 py-3">
                  <p><b>{many(likely.length, "line")} not taken.</b> {likely.length === 1 ? "Is it" : "Is one of them"} a name or a category?</p>
                  <ul className="mt-1 max-h-72 overflow-auto">{likely.map(line)}</ul>
                </section>
              )}
              <div className="max-h-96 overflow-auto border border-line bg-paper px-4 py-2" tabIndex={0} role="region" aria-label="What we found">
                <ul>
                  {rows.map((c, i) => (
                    <li key={c.key} className={cx("border-b border-line py-1.5", i && c.group !== rows[i - 1]!.group ? "mt-4" : "")}>
                      {(i === 0 || c.group !== rows[i - 1]!.group) && c.group && <b className="block font-head text-lg">{c.group}</b>}
                      {open === c.key ? (
                        <div className="grid gap-3 py-2">
                          <Field id={`p${c.key}`} label="Category"><input id={`p${c.key}`} className="field" maxLength={LONGEST} value={c.name} onChange={(e) => change(c.key, { name: e.target.value })} autoFocus /></Field>
                          <Field id={`n${c.key}`} label="Names, one in each line"><textarea id={`n${c.key}`} className="field" rows={Math.max(3, Math.min(10, c.nominees.length + 1))} defaultValue={c.nominees.join("\n")} key={c.nominees.length ? "names" : "empty"} onChange={(e) => change(c.key, { nominees: e.target.value.split("\n").map((n) => n.trim()).filter(Boolean) })} /></Field>
                          <div className="flex flex-wrap items-end gap-3">
                            <Button size="sm" onClick={() => setOpen(null)}>Done</Button>
                            {rows.length > 1 && <label className="flex items-center gap-2 text-sm">Join with<select className="field w-auto max-w-48" value="" onChange={(e) => join(c, Number(e.target.value))}><option value="" disabled>another category</option>{rows.filter((o) => o.key !== c.key).map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}</select></label>}
                            <Button size="sm" look="quiet" onClick={() => drop(c.key)}>Delete it</Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-4">
                          <span className="min-w-0 break-words"><b>{c.name}</b> <span className="text-sm text-muted">{c.nominees.join(", ")}</span></span>
                          <Button size="sm" look="quiet" aria-label={`Change ${c.name}`} onClick={() => setOpen(c.key)}>Change</Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              {read.joined.length > 0 && (
                <details className="max-w-prose">
                  <summary className="cursor-pointer font-semibold">{many(read.joined.length, "name")} written in two ways, joined into one</summary>
                  <ul className="mt-1 text-sm">{read.joined.map((j, i) => <li key={i}>{j.category}: &ldquo;{j.left}&rdquo; is the same as &ldquo;{j.kept}&rdquo;, so the first one stays.</li>)}</ul>
                </details>
              )}
              {page.length > 0 && (
                <details>
                  <summary className="cursor-pointer font-semibold">{many(page.length, "more line")} that {page.length === 1 ? "looks" : "look"} like the page around the list</summary>
                  <ul className="mt-1 max-h-72 overflow-auto bg-paper px-4">{page.map(line)}</ul>
                </details>
              )}
              {found > 0 && <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5" checked={names} onChange={(e) => setNames(e.target.checked)} /><span>Take the names too<span className="block text-sm text-muted">Last year&rsquo;s winners make a good start for this year&rsquo;s names.</span></span></label>}
              {long && <Notice kind="warning" live title={`Too long: ${long.name}`}>A category or a name can have {LONGEST} characters. Shorten it with &ldquo;Change&rdquo;, so that it fits on the ballot.</Notice>}
              <div className="flex flex-wrap gap-3">
                <Button disabled={Boolean(long)} onClick={() => use(toTree(), !has)}>{has ? "Add them to the ballot" : "Use this list"}</Button>
                {has && <Button look="plain" disabled={Boolean(long)} onClick={() => use(toTree(), true)}>Replace everything with them</Button>}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
/** Of two spellings of one name the first one stays, like everywhere on a ballot. */
const once = (list: string[]) => { const seen = new Set<string>(); return list.filter((n) => { const key = nameKey(n) || n; if (seen.has(key)) return false; seen.add(key); return true; }); };
