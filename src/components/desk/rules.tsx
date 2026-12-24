"use client";
import { useState } from "react";
import { advertisersAction, saveSetupAction } from "@/app/app/desk-actions";
import type { Rules } from "@/lib/ballot";
import { ActionForm, Submit, useAction } from "../forms";
import { Button, cx, Field, Notice, Spinner } from "../ui";

type Dates = { nominateFrom: string; nominateUntil: string; voteFrom: string; voteUntil: string };
export interface Setup { title: string; intro: string; slug: string; rules: Rules; dates: Dates }

function Choice<T extends string | number | boolean>({ name, legend, value, set, options, disabled }: { name: string; legend: string; value: T; set: (v: T) => void; options: { v: T; name: string; text?: string }[]; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 font-semibold">{legend}</legend>
      <div className="border-t border-line">
        {options.map((o) => (
          <label key={String(o.v)} className={cx("flex items-start gap-3.5 border-b border-line px-2 py-2.5", value === o.v ? "bg-blue-wash" : "hover:bg-field")}>
            <input type="radio" name={name} className="sr-only" checked={value === o.v} onChange={() => set(o.v)} />
            <span className="oval mt-1" aria-hidden="true" />
            <span>{o.name}{o.text && <span className="block text-sm text-muted">{o.text}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function RulesForm({ id, setup, zone, address, open, started, places }: { id: string; setup: Setup; zone: string; address: string; /** The address is public already. */ open: boolean; /** Nominations have begun. */ started: boolean; places: number }) {
  const [s, setS] = useState(setup);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const put = (x: Partial<Setup>) => { setS((o) => ({ ...o, ...x })); setSaved(false); };
  const rule = (x: Partial<Rules>) => put({ rules: { ...s.rules, ...x } });
  const date = (k: keyof Dates, label: string, disabled = false) => <Field id={k} label={label}><input id={k} type="datetime-local" className="field" value={s.dates[k]} disabled={disabled} onChange={(e) => put({ dates: { ...s.dates, [k]: e.target.value } })} /></Field>;
  const r = s.rules;
  return (
    <form className="grid gap-12" onSubmit={(e) => { e.preventDefault(); run(() => saveSetupAction(id, s), () => setSaved(true)); }}>
      <section className="grid max-w-2xl gap-5">
        <h2 className="text-xl">Name and introduction</h2>
        <Field id="title" label="Name"><input id="title" className="field" value={s.title} onChange={(e) => put({ title: e.target.value })} required maxLength={90} /></Field>
        <Field id="intro" label="Introduction" optional hint="One or two sentences at the top of the ballot."><textarea id="intro" className="field" rows={3} maxLength={600} value={s.intro} onChange={(e) => put({ intro: e.target.value })} aria-describedby="intro-hint" /></Field>
        <Field id="slug" label="Address" hint={open ? "Public already, so it stays as it is." : undefined}><span className="flex flex-wrap items-center gap-1"><span className="text-muted">{address}/</span><input id="slug" className="field w-auto min-w-0 flex-1 basis-40" value={s.slug} disabled={open} onChange={(e) => put({ slug: e.target.value })} maxLength={54} /></span></Field>
      </section>
      <section className="grid gap-5">
        <div><h2 className="text-xl">Dates</h2><p className="mt-1 text-muted">All times are {zone.replace(/_/g, " ").replace(/\//g, ", ")} time. Once voting is open, the closing date can only move later.</p></div>
        <Choice name="nominations" legend="Who puts the names on the ballot?" value={r.nominations} set={(nominations) => rule({ nominations })} disabled={started} options={[{ v: true, name: "Readers nominate first", text: "Then you check the names, and readers vote. Two rounds, twice the visits." }, { v: false, name: "We put the names on", text: "One round. Good for a first try, or with last year's names." }]} />
        {r.nominations && <div className="grid gap-5 sm:grid-cols-2">{date("nominateFrom", "Nominations open", started)}{date("nominateUntil", "Nominations close")}</div>}
        <div className="grid gap-5 sm:grid-cols-2">{date("voteFrom", "Voting opens")}{date("voteUntil", "Voting closes")}</div>
        {r.nominations && <Field id="finalists" label="Names per category that go on to the vote" hint="The most nominated ones. You still have the last word."><input id="finalists" type="number" min={2} max={50} className="field max-w-28" value={r.finalists} onChange={(e) => rule({ finalists: Number(e.target.value) })} aria-describedby="finalists-hint" /></Field>}
      </section>
      <section className="grid gap-7">
        <div><h2 className="text-xl">Rules</h2><p className="mt-1 text-muted">They stand on the public count page and lock when voting opens.</p></div>
        <Choice name="frequency" legend="How often can a reader vote?" value={r.frequency} set={(frequency) => rule({ frequency })} options={[{ v: "once", name: "Once", text: "One vote per category. Fairest, and easiest to explain." }, { v: "daily", name: "Once a day", text: "One vote per category and day. More visits, and an advantage for whoever has the most patient fans." }]} />
        <Field id="min" label="Categories a ballot needs at least" hint={`This ballot has ${places}. A few categories per ballot make it hard to vote for a single friend only.`}><input id="min" type="number" min={1} max={50} className="field max-w-28" value={r.minCategories} onChange={(e) => rule({ minCategories: Number(e.target.value) })} aria-describedby="min-hint" /></Field>
        <Choice name="places" legend="Which places do you announce?" value={r.places} set={(places) => rule({ places })} options={[{ v: 1, name: "The winner only" }, { v: 2, name: "First and second" }, { v: 3, name: "First, second and third" }]} />
        <Choice name="showVotes" legend="Print the number of votes next to winners?" value={r.showVotes} set={(showVotes) => rule({ showVotes })} options={[{ v: false, name: "No", text: "Readers see how many votes each category got, not each name." }, { v: true, name: "Yes" }]} />
        <Choice name="paper" legend="Paper ballots from your print edition" value={r.paper} set={(paper) => rule({ paper })} options={[{ v: "none", name: "None" }, { v: "shown", name: "Show them, do not count them", text: "You type in the totals. They stand apart on the count page." }, { v: "counted", name: "Count them", text: "They decide places too. The count page says how many places they changed." }]} />
        <Choice name="showBought" legend="Say how many winners bought something on this ballot?" value={r.showBought} set={(showBought) => rule({ showBought })} options={[{ v: true, name: "Yes", text: "This answers the question every year: do you have to pay to win?" }, { v: false, name: "No", text: "The count page then says that you chose not to show it." }]} />
        <Choice name="showAdvertisers" legend="Say how many winners advertise with you?" value={r.showAdvertisers} set={(showAdvertisers) => rule({ showAdvertisers })} options={[{ v: true, name: "Yes", text: "Paste your advertisers below. Only numbers are published, never the list." }, { v: false, name: "No", text: "The count page then says that you chose not to show it." }]} />
      </section>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>{pending && <Spinner />}Save rules and dates</Button>
        {saved && <span role="status" className="font-semibold">Saved.</span>}
        {error && <Notice kind="problem" live className="w-full max-w-2xl">{error}</Notice>}
      </div>
    </form>
  );
}

export function Advertisers({ id, entries }: { id: string; entries: number | null }) {
  return (
    <section className="max-w-2xl border-t border-line pt-8">
      <h2 className="text-xl">Your advertisers</h2>
      <p className="mt-1 mb-4 text-muted">Paste the names of the businesses that advertised with you in the past twelve months, one per line. We compare them with the winners and publish two numbers. The list itself is stored encrypted and never shown. It locks when voting opens.</p>
      {entries !== null && <Notice className="mb-4" kind="done">{entries.toLocaleString("en-US")} names are stored. Pasting again replaces them.</Notice>}
      <ActionForm action={advertisersAction.bind(null, id)} done="Stored." clear>
        <Field id="names" label="Names"><textarea id="names" name="names" rows={6} className="field" /></Field>
        <Submit look="plain" className="w-fit">Store the list</Submit>
      </ActionForm>
    </section>
  );
}
