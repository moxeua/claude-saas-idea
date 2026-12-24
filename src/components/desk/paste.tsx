"use client";
import { useRef, useState } from "react";
import type { Imported } from "@/import/ballot";
import { linesFromDom } from "@/import/lines";
import { readPasted, type Pasted } from "@/import/pasted";
import type { BroughtGroup } from "@/lib/bring";
import { many } from "@/lib/words";
import { Button, cx, Field, Notice } from "../ui";

/** Last year's list from anywhere. It is read in the browser and shown before anything is kept. */
export function Paste({ has, use, close }: { has: boolean; use: (more: BroughtGroup[], replace: boolean) => void; close?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [pasted, setPasted] = useState<Pasted | null>(null);
  const [example, setExample] = useState("");
  const [names, setNames] = useState(true);
  const [read, setRead] = useState<Imported | null>(null);
  const take = (p: Pasted) => { setPasted(p); setExample(""); setRead(readPasted(p)); };
  const found = read ? read.categories.reduce((n, c) => n + c.nominees.length, 0) : 0;
  const toTree = (r: Imported): BroughtGroup[] => {
    const by = new Map<string, BroughtGroup>();
    for (const c of r.categories) {
      const name = c.group || "Categories";
      if (!by.has(name)) by.set(name, { name, categories: [] });
      by.get(name)!.categories.push({ name: c.name, nominees: names ? c.nominees.map((n) => ({ name: n })) : [] });
    }
    return [...by.values()];
  };
  return (
    <section className="grid gap-4 border-t-[3px] border-blue bg-field px-5 py-5">
      <div className="flex items-start justify-between gap-4"><h2 className="text-lg">Paste last year&rsquo;s list</h2>{close && <Button size="sm" look="quiet" onClick={close}>Close</Button>}</div>
      {!pasted && (
        <>
          <p className="max-w-prose">Open last year&rsquo;s winners on your website, or the document or spreadsheet. Select everything, copy it, and paste it here. Nothing is saved until you say so.</p>
          <div ref={box} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Paste the list here" tabIndex={0} className="field min-h-40 overflow-auto bg-paper" onPaste={(e) => {
            e.preventDefault();
            const html = e.clipboardData.getData("text/html");
            take({ page: html ? linesFromDom(new DOMParser().parseFromString(html, "text/html").body) : [], text: e.clipboardData.getData("text/plain") });
          }} />
          <div><Button look="plain" onClick={() => { const text = box.current?.innerText.trim(); if (text) take({ page: [], text }); }}>Read it</Button></div>
        </>
      )}
      {read && pasted && (
        <>
          {read.categories.length ? (
            <p role="status"><b>We found {many(read.categories.length, "category", "categories")} and {found ? many(found, "name") : "no names"}.</b> Lists are written in many ways, so look through them. You can fix single lines in the next step.</p>
          ) : (
            <Notice kind="warning" title="We could not find categories in this text">Type one category below exactly as it stands in the text. Then we know what to look for.</Notice>
          )}
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setRead(readPasted(pasted, example)); }}>
            <div className="min-w-0 flex-1 basis-64"><Field id="example" label="Not right? A category looks like this:"><input id="example" className="field" value={example} onChange={(e) => setExample(e.target.value)} placeholder="Best Burger" /></Field></div>
            <Button type="submit" look="plain">Read it again</Button>
            <Button look="quiet" onClick={() => { setPasted(null); setRead(null); }}>Paste something else</Button>
          </form>
          {read.categories.length > 0 && (
            <>
              <div className="max-h-96 overflow-auto border border-line bg-paper px-4 py-2" tabIndex={0} role="region" aria-label="What we found">
                <ul>{read.categories.map((c, i) => <li key={i} className={cx("border-b border-line py-1.5", i && c.group !== read.categories[i - 1]!.group ? "mt-4" : "")}>{(i === 0 || c.group !== read.categories[i - 1]!.group) && c.group && <b className="block font-head text-lg">{c.group}</b>}<b>{c.name}</b> <span className="text-sm text-muted">{c.nominees.join(", ")}</span></li>)}</ul>
              </div>
              {found > 0 && <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5" checked={names} onChange={(e) => setNames(e.target.checked)} /><span>Take the names too<span className="block text-sm text-muted">Last year&rsquo;s winners make a good start for this year&rsquo;s names.</span></span></label>}
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => use(toTree(read), !has)}>{has ? "Add them to the ballot" : "Use this list"}</Button>
                {has && <Button look="plain" onClick={() => use(toTree(read), true)}>Replace everything with them</Button>}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
