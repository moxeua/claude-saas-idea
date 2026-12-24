"use client";
import { useId, useState, useSyncExternalStore } from "react";
import { COUNTRIES, REGIONS } from "@/lib/countries";
import { contrast, readable } from "@/lib/colour";
import { homeZone, splitZone } from "@/lib/zones";
import { PictureField } from "../picture-field";
import { Field } from "../ui";

export interface PublicationValues { name: string; place: string; country: string; region: string; timezone: string; color: string; website: string; replyTo: string; logoId: string | null }
const zones = () => { try { return Intl.supportedValuesOf("timeZone"); } catch { return []; } };

const never = () => () => {};

/** Name, town and clock of a paper. The clock decides when a ballot closes. */
export function PublicationFields({ value, more, start }: { value?: PublicationValues; more?: boolean; /** What we know about a paper that has no account yet. */ start?: { name: string; place: string } }) {
  const [country, setCountry] = useState(value?.country ?? "US");
  const [region, setRegion] = useState(value?.region ?? "");
  const [picked, setZone] = useState(value?.timezone);
  const [colour, setColour] = useState(value?.color ?? "#1b3fc4");
  // The place decides, until somebody chooses a zone. The list of zones and the computer's own zone are only known in the browser.
  const browser = useSyncExternalStore(never, () => true, () => false);
  const zone = picked ?? homeZone(country, region) ?? (browser ? Intl.DateTimeFormat().resolvedOptions().timeZone : "");
  const all = browser ? zones() : [];
  const regions = REGIONS[country];
  // Several papers can stand on one page, so every field needs an id of its own.
  const at = useId();
  return (
    <>
      <Field id={`${at}name`} label="Name of the paper or magazine"><input id={`${at}name`} name="name" className="field" defaultValue={value?.name ?? start?.name} required maxLength={80} placeholder="Elk Creek Herald" /></Field>
      <Field id={`${at}place`} label="Town or area it covers"><input id={`${at}place`} name="place" className="field" defaultValue={value?.place ?? start?.place} required maxLength={80} placeholder="Elk Creek" /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${at}country`} label="Country"><select id={`${at}country`} name="country" className="field" value={country} onChange={(e) => { setCountry(e.target.value); setRegion(""); }}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
        {regions ? <Field id={`${at}region`} label="State or province"><select id={`${at}region`} name="region" className="field" value={region} onChange={(e) => setRegion(e.target.value)} required><option value="" disabled>Choose one</option>{regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></Field> : <input type="hidden" name="region" value="" />}
      </div>
      <Field id={`${at}timezone`} label="Time zone" hint={`Voting opens and closes by this clock.${regions && splitZone(country, region) ? ` A part of ${regions.find((r) => r.code === region)?.name} lives by another one, so check it.` : ""}`}>
        <select id={`${at}timezone`} name="timezone" className="field" value={zone} onChange={(e) => setZone(e.target.value)} required aria-describedby={`${at}timezone-hint`}>
          {zone === "" && <option value="" disabled>Choose one</option>}
          {[...new Set([zone, ...all])].filter(Boolean).map((z) => <option key={z} value={z}>{z.replace(/_/g, " ").replace(/\//g, ", ")}</option>)}
        </select>
      </Field>
      {more && (
        <>
          <Field id={`${at}website`} label="Website" optional><input id={`${at}website`} name="website" className="field" defaultValue={value?.website} placeholder="https://" maxLength={300} /></Field>
          <Field id={`${at}replyTo`} label="Email for answers" optional hint="Readers and businesses who answer a mail reach this address."><input id={`${at}replyTo`} name="replyTo" type="email" className="field" defaultValue={value?.replyTo} maxLength={254} aria-describedby={`${at}replyTo-hint`} /></Field>
          <Field id={`${at}color`} label="Your color" hint={contrast(colour, "#ffffff") < 4.5 ? "White text is hard to read on this color, so pages use a darker shade of it." : "Used for buttons and ribbons on your pages."}>
            <span className="flex items-center gap-3">
              <input id={`${at}color`} name="color" type="color" value={colour} onChange={(e) => setColour(e.target.value)} className="h-12 w-20 rounded border border-edge bg-paper p-1" aria-describedby={`${at}color-hint`} />
              <span className="tail px-4 py-2 pr-7 text-sm font-semibold text-paper" style={{ background: readable(colour) }}>Vote for us</span>
            </span>
          </Field>
          <PictureField name="logo" label="Logo" current={value?.logoId ?? null} most={800} />
        </>
      )}
    </>
  );
}
