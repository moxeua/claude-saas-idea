"use client";
import { useState } from "react";
import { advertisersAction, doubtAction, saveSetupAction } from "@/app/app/desk-actions";
import type { Rules } from "@/lib/ballot";
import { zoneName } from "@/lib/dates";
import { Choice } from "../choice";
import { ActionForm, Submit, useAction } from "../forms";
import { Button, Field, Notice, Spinner } from "../ui";

type Dates = { nominateFrom: string; nominateUntil: string; voteFrom: string; voteUntil: string };
export interface Setup { title: string; intro: string; slug: string; rules: Rules; dates: Dates }

export function RulesForm({ id, setup, zone, address, open, started, places, undecided }: { id: string; setup: Setup; zone: string; address: string; /** The address is public already. */ open: boolean; /** Nominations have begun. */ started: boolean; places: number; /** Nobody has said yet whether to count the advertisers among the winners. */ undecided: boolean }) {
  const [s, setS] = useState(setup);
  const [saved, setSaved] = useState(false);
  const [advertise, setAdvertise] = useState(undecided ? null : setup.rules.showAdvertisers);
  const [choose, setChoose] = useState(false);
  const { pending, error, run } = useAction();
  const put = (x: Partial<Setup>) => { setS((o) => ({ ...o, ...x })); setSaved(false); };
  const rule = (x: Partial<Rules>) => put({ rules: { ...s.rules, ...x } });
  const date = (k: keyof Dates, label: string, disabled = false) => <Field id={k} label={label}><input id={k} type="datetime-local" className="field" value={s.dates[k]} disabled={disabled} onChange={(e) => put({ dates: { ...s.dates, [k]: e.target.value } })} /></Field>;
  const r = s.rules;
  return (
    <form className="grid gap-12" onSubmit={(e) => {
      e.preventDefault();
      if (advertise === null) { setChoose(true); e.currentTarget.querySelector<HTMLInputElement>("input[name=showAdvertisers]")?.focus(); return; }
      run(() => saveSetupAction(id, s), () => setSaved(true));
    }}>
      <section className="grid max-w-2xl gap-5">
        <h2 className="text-xl">Name and introduction</h2>
        <Field id="title" label="Name"><input id="title" className="field" value={s.title} onChange={(e) => put({ title: e.target.value })} required maxLength={90} /></Field>
        <Field id="intro" label="Introduction" optional hint="One or two sentences at the top of the ballot."><textarea id="intro" className="field" rows={3} maxLength={600} value={s.intro} onChange={(e) => put({ intro: e.target.value })} aria-describedby="intro-hint" /></Field>
        <Field id="slug" label="Address" hint={open ? "Public already, so it stays as it is." : undefined}><span className="flex flex-wrap items-center gap-1"><span className="text-muted">{address}/</span><input id="slug" className="field w-auto min-w-0 flex-1 basis-40" value={s.slug} disabled={open} onChange={(e) => put({ slug: e.target.value })} maxLength={54} /></span></Field>
      </section>
      <section className="grid gap-5">
        <div><h2 className="text-xl">Dates</h2><p className="mt-1 text-muted">All times are {zoneName(zone)} time. Once voting is open, the closing date can only move later.</p><p className="mt-1 text-muted">Leave at least three days between the last vote and your print deadline: one for the votes held back, two in case readers have to be asked whether they voted.</p></div>
        <Choice name="nominations" legend="Who puts the names on the ballot?" value={r.nominations} set={(nominations) => rule({ nominations })} disabled={started} options={[{ v: true, name: "Readers nominate first", text: "Then you check the names, and readers vote. Two rounds, twice the visits." }, { v: false, name: "We put the names on", text: "One round. Good for a first try, or with last year’s names." }]} />
        {r.nominations && <div className="grid gap-5 sm:grid-cols-2">{date("nominateFrom", "Nominations open", started)}{date("nominateUntil", "Nominations close")}</div>}
        <div className="grid gap-5 sm:grid-cols-2">{date("voteFrom", "Voting opens")}{date("voteUntil", "Voting closes")}</div>
        {r.nominations && <Field id="finalists" label="Names per category that go on to the vote" hint="The most nominated ones. You still have the last word."><input id="finalists" type="number" min={2} max={50} className="field max-w-28" value={r.finalists} onChange={(e) => rule({ finalists: Number(e.target.value) })} aria-describedby="finalists-hint" /></Field>}
      </section>
      <section className="grid gap-7">
        <div><h2 className="text-xl">Rules</h2><p className="mt-1 text-muted">They stand on the public count page and lock when voting opens.</p></div>
        <Choice name="frequency" legend="How often can a reader vote?" value={r.frequency} set={(frequency) => rule({ frequency })} options={[{ v: "once", name: "Once", text: "One vote per category. The fairest rule, and the easiest to explain." }, { v: "daily", name: "Once a day", text: "One vote per category and day. More visits, and an advantage for whoever has the most patient fans." }]} />
        <Field id="min" label="Categories a ballot needs at least" hint={`This ballot has ${places}. A few categories per ballot make it hard to vote for a single friend only.`}><input id="min" type="number" min={1} max={50} className="field max-w-28" value={r.minCategories} onChange={(e) => rule({ minCategories: Number(e.target.value) })} aria-describedby="min-hint" /></Field>
        <Choice name="places" legend="Which places do you announce?" value={r.places} set={(places) => rule({ places })} options={[{ v: 1, name: "The winner only" }, { v: 2, name: "First and second" }, { v: 3, name: "First, second and third" }]} />
        <Choice name="showVotes" legend="Print the number of votes next to winners?" value={r.showVotes} set={(showVotes) => rule({ showVotes })} options={[{ v: false, name: "No", text: "Readers see how many votes each category got, not each name." }, { v: true, name: "Yes" }]} />
        <Choice name="paper" legend="Paper ballots from your print edition" value={r.paper} set={(paper) => rule({ paper })} options={[{ v: "none", name: "None" }, { v: "shown", name: "Show them, do not count them", text: "You type in the totals. They stand apart on the count page." }, { v: "counted", name: "Count them", text: "They decide places too. The count page says how many places they changed." }]} />
        <Choice name="showBought" legend="Say how many winners bought something on this ballot?" value={r.showBought} set={(showBought) => rule({ showBought })} options={[{ v: true, name: "Yes", text: "This answers the question every year: do you have to pay to win?" }, { v: false, name: "No", text: "The count page then says that you chose not to show it." }]} />
        <Choice name="showAdvertisers" legend="Say how many winners advertise with you?" value={advertise} set={(v) => { setAdvertise(v); setChoose(false); rule({ showAdvertisers: v }); }} error={choose ? "Choose one of the two." : undefined} options={[
          { v: true, name: "Yes", text: "Readers see a sentence like “9 of the 24 first-place businesses are on the list of 140 advertisers the publisher gave before voting opened.” You paste the list below. The names stay secret." },
          { v: false, name: "No", text: "Readers see “The publisher chose not to show how many winners advertise with them.”" },
        ]} />
        <p className="-mt-3 max-w-2xl text-sm text-muted">Good businesses often advertise, so the first number can look high in an honest year. Think about it now: neither the choice nor the list can change once voting is open.</p>
      </section>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>{pending && <Spinner />}Save rules and dates</Button>
        {saved && <span role="status" className="font-semibold">Saved.</span>}
        {error && <Notice kind="problem" live className="w-full max-w-2xl">{error}</Notice>}
      </div>
    </form>
  );
}

export function Advertisers({ id, entries, matched, doubts }: { id: string; entries: number | null; /** Names on the ballot that are on the list. */ matched: string[]; doubts: { name: string; advertiser: string }[] }) {
  const { pending, error, run } = useAction();
  return (
    <section id="advertisers" className="max-w-2xl border-t border-line pt-8">
      <h2 className="text-xl">Your advertisers</h2>
      <p className="mt-1 mb-4 text-muted">Paste the names of the businesses that advertised with you in the past twelve months, one per line. We match them with the winners by name and publish two numbers. The list itself is stored encrypted and never shown. It locks when voting opens.</p>
      {entries !== null && <Notice className="mb-4" kind="done">{entries.toLocaleString("en-US")} names are stored. Pasting again replaces them.</Notice>}
      <ActionForm action={advertisersAction.bind(null, id)} done="Stored." clear>
        <Field id="names" label="Names"><textarea id="names" name="names" rows={6} className="field" /></Field>
        <Submit look="plain" className="w-fit">Store the list</Submit>
      </ActionForm>
      {entries !== null && (
        <div className="mt-6">
          <h3 className="text-lg">{matched.length ? `${matched.length.toLocaleString("en-US")} of your advertisers ${matched.length === 1 ? "is" : "are"} on the ballot` : "None of them is on the ballot so far"}</h3>
          <p className="mt-1 text-muted">{matched.length ? matched.join(", ") : "We compare the names again whenever one is added."}</p>
        </div>
      )}
      {doubts.length > 0 && (
        <div className="mt-8">
          <h3 className="text-lg">Is this the same business?</h3>
          <p className="mt-1 mb-3 text-muted">These names on the ballot look like one of your advertisers. If you leave one open and it wins, the count page says so.</p>
          <ul className="border-t border-line">
            {doubts.map((d) => (
              <li key={`${d.name}|${d.advertiser}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line py-3">
                <span className="min-w-0"><b>{d.name}</b> on the ballot, <b>{d.advertiser}</b> on your list</span>
                <span className="flex gap-2">
                  <Button size="sm" look="plain" disabled={pending} aria-label={`${d.name} and ${d.advertiser} are the same`} onClick={() => run(() => doubtAction(id, { ...d, same: true }))}>The same</Button>
                  <Button size="sm" look="quiet" disabled={pending} aria-label={`${d.name} and ${d.advertiser} are two businesses`} onClick={() => run(() => doubtAction(id, { ...d, same: false }))}>Two businesses</Button>
                </span>
              </li>
            ))}
          </ul>
          {error && <Notice className="mt-3" kind="problem" live>{error}</Notice>}
        </div>
      )}
    </section>
  );
}
