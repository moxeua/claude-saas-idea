"use client";
import { useState } from "react";
import { gapsText, rulesGaps, rulesText, type RulesInput } from "@/lib/rules-text";
import { Choice } from "../choice";
import { seen } from "../seen";
import { Button, Field } from "../ui";
import { CopyButton } from "./copy";
import { save } from "./save";

const START: RulesInput = { title: "", paper: "", area: "", contact: "", nominateFrom: "", nominateUntil: "", voteFrom: "", voteUntil: "", nominations: true, finalists: 5, frequency: "once", minCategories: 5, places: 3, staff: "excluded", selling: true, confirm: true };

export function RulesWriter() {
  const [v, setV] = useState(START);
  const put = (x: Partial<RulesInput>) => setV((o) => ({ ...o, ...x }));
  const text = rulesText(v);
  const used = (how: string) => seen("tool_used", { tool: "rules", how });
  const input = (key: "title" | "paper" | "area" | "contact", label: string, placeholder: string, max = 90) => <Field id={key} label={label}><input id={key} className="field" value={v[key]} maxLength={max} placeholder={placeholder} onChange={(e) => put({ [key]: e.target.value })} /></Field>;
  const date = (key: "nominateFrom" | "nominateUntil" | "voteFrom" | "voteUntil", label: string) => <Field id={key} label={label}><input id={key} type="date" className="field" value={v[key]} onChange={(e) => put({ [key]: e.target.value })} /></Field>;
  const yes = (yesText: string, noText: string) => [{ v: true, name: yesText }, { v: false, name: noText }];
  return (
    <div className="grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <form className="grid gap-6 no-print" onSubmit={(e) => e.preventDefault()}>
        {input("title", "Name of the vote", "Best of Wren County 2027")}
        {input("paper", "Name of your paper", "The Wren County Post")}
        {input("area", "Area", "Wren County")}
        {input("contact", "Where questions go", "ballot@yourpaper.com")}
        <Choice name="nominations" legend="Do readers nominate first?" value={v.nominations} set={(nominations) => put({ nominations })} options={yes("Yes, then they vote on the finalists", "No, we put the names on the ballot")} />
        {v.nominations && <div className="grid gap-5 sm:grid-cols-2">{date("nominateFrom", "Nominations open")}{date("nominateUntil", "Nominations close")}</div>}
        {v.nominations && <Field id="finalists" label="Finalists in each category"><input id="finalists" type="number" min={2} max={20} className="field max-w-28" value={v.finalists} onChange={(e) => put({ finalists: Number(e.target.value) })} /></Field>}
        <div className="grid gap-5 sm:grid-cols-2">{date("voteFrom", "Voting opens")}{date("voteUntil", "Voting closes")}</div>
        <Choice name="frequency" legend="How often can a reader vote?" value={v.frequency} set={(frequency) => put({ frequency })} options={[{ v: "once", name: "Once" }, { v: "daily", name: "Once a day" }]} />
        <Field id="min" label="Categories a ballot needs at least" hint="Makes it hard to come only for a friend. Write 1 for no minimum."><input id="min" type="number" min={1} max={50} className="field max-w-28" value={v.minCategories} onChange={(e) => put({ minCategories: Number(e.target.value) })} aria-describedby="min-hint" /></Field>
        <Choice name="confirm" legend="Do readers confirm an email address?" value={v.confirm} set={(confirm) => put({ confirm })} options={yes("Yes", "No")} />
        <Choice name="places" legend="Which places do you publish?" value={v.places} set={(places) => put({ places })} options={[{ v: 1, name: "The winner only" }, { v: 2, name: "First and second" }, { v: 3, name: "First, second and third" }]} />
        <Choice name="staff" legend="Can your own staff be nominated?" value={v.staff} set={(staff) => put({ staff })} options={[{ v: "excluded", name: "No" }, { v: "allowed", name: "Yes, and we say so if they win" }]} />
        <Choice name="selling" legend="Do you sell larger entries or sponsorships?" value={v.selling} set={(selling) => put({ selling })} options={yes("Yes", "No")} />
      </form>
      <section aria-labelledby="result" className="lg:sticky lg:top-6">
        <div className="mb-3 flex flex-wrap items-center gap-3 no-print">
          <h2 id="result" className="mr-auto text-xl">Your rules</h2>
          <CopyButton text={() => text} onCopy={() => used("copy")}>Copy</CopyButton>
          <Button look="plain" onClick={() => { used("save"); save("vote-rules.txt", text); }}>Save</Button>
          <Button look="plain" onClick={() => { used("print"); window.print(); }}>Print</Button>
        </div>
        <p className="mb-3 text-sm text-muted no-print" role="status">{gapsText(rulesGaps(text))}</p>
        <div className="sheet max-h-[75vh] overflow-y-auto p-6 whitespace-pre-line sm:p-8 print:max-h-none print:overflow-visible print:border-0 print:p-0" tabIndex={0} role="region" aria-label="Text of the rules">
          {text.trim().split("\n\n").map((block, i) => {
            const [head, ...lines] = block.split("\n");
            return i === 0 ? <p key={i} className="font-head text-xl font-extrabold">{head}</p> : <div key={i} className="mt-5"><p className="font-semibold">{head}</p>{lines.map((l) => <p key={l} className="mt-1">{l}</p>)}</div>;
          })}
        </div>
      </section>
    </div>
  );
}
