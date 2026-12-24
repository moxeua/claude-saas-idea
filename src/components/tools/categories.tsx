"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { bring } from "@/lib/bring";
import { READY, READY_COUNT, SETS } from "@/lib/ready";
import { many } from "@/lib/words";
import { seen } from "../seen";
import { Button } from "../ui";
import { CopyButton } from "./copy";
import { save } from "./save";

const idOf = (group: string, category: string) => `${group}|${category}`;
const ALL = READY.flatMap((g) => g.categories.map((c) => idOf(g.group, c)));
const SMALL = new Set<string>(SETS.small.groups.flatMap((g) => g.categories));

export function CategoryPicker() {
  const router = useRouter();
  const [chosen, setChosen] = useState(() => new Set(ALL));
  const [used, setUsed] = useState(false);
  const flip = (id: string) => setChosen((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });
  const groups = READY.map((g) => ({ name: g.group, categories: g.categories.filter((c) => chosen.has(idOf(g.group, c))) })).filter((g) => g.categories.length);
  const use = (how: string) => { if (!used) seen("tool_used", { tool: "categories", how, chosen: chosen.size }); setUsed(true); };
  const sets: [string, string[]][] = [[`All ${READY_COUNT}`, ALL], ["A small vote", READY.flatMap((g) => g.categories.filter((c) => SMALL.has(c)).map((c) => idOf(g.group, c)))], ["None", []]];
  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 border-y border-ink bg-paper px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
          <p className="mr-auto min-w-32" role="status"><b className="font-head text-xl font-extrabold tabular-nums">{chosen.size}</b> chosen</p>
          <CopyButton text={() => groups.map((g) => [g.name.toUpperCase(), ...g.categories].join("\n")).join("\n\n")} onCopy={() => use("copy")}>Copy</CopyButton>
          <Button look="plain" disabled={!chosen.size} onClick={() => { use("csv"); save("best-of-categories.csv", ["Group,Category", ...groups.flatMap((g) => g.categories.map((c) => `${JSON.stringify(g.name)},${JSON.stringify(c)}`))].join("\r\n"), "text/csv"); }}>Spreadsheet</Button>
          <Button disabled={!chosen.size} onClick={() => { use("ballot"); bring("the category list", groups.map((g) => ({ name: g.name, categories: g.categories.map((name) => ({ name, nominees: [] })) }))); router.push("/signup?from=categories"); }}>Make a ballot with these</Button>
        </div>
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 text-sm"><span className="text-muted">Start with</span>{sets.map(([name, ids]) => <button key={name} type="button" className="link min-h-11" onClick={() => setChosen(new Set(ids))}>{name}</button>)}</p>
      <div className="mt-6 grid gap-12">
        {READY.map((g) => {
          const ids = g.categories.map((c) => idOf(g.group, c));
          const on = ids.filter((id) => chosen.has(id)).length;
          return (
            <fieldset key={g.group}>
              <legend className="w-full border-b-[3px] border-ink pb-1.5">
                <span className="flex items-baseline justify-between gap-4"><span className="font-head text-xl font-extrabold">{g.group}</span><button type="button" className="link min-h-11 text-sm" onClick={() => setChosen((old) => { const next = new Set(old); ids.forEach((id) => (on === ids.length ? next.delete(id) : next.add(id))); return next; })}>{on === ids.length ? "None of these" : "All of these"}<span className="sr-only">: {g.group}</span></button></span>
              </legend>
              <div className="mt-1 gap-x-10 sm:columns-2 lg:columns-3">
                {g.categories.map((c) => (
                  <label key={c} className="flex min-h-11 break-inside-avoid items-center gap-3.5 border-b border-line py-1.5 hover:bg-field">
                    <input type="checkbox" className="sr-only" checked={chosen.has(idOf(g.group, c))} onChange={() => flip(idOf(g.group, c))} />
                    <span className="oval" aria-hidden="true" />{c}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{many(chosen.size, "category", "categories")} chosen</p>
    </div>
  );
}
