"use client";
import { type ReactNode } from "react";
import { COUNTRY_OPTIONS, countryName, REGIONS, STATE_OPTIONS, stateName } from "@/engine/places";
import { FIELD_LABELS, FUNCTION_LABELS, INDUSTRIES, INDUSTRY_LABELS, JOB_FUNCTIONS, SENIORITIES, SENIORITY_LABELS, type FieldKey, type Spec } from "@/engine/types";
import { Button } from "../ui";
import { names, sizeText } from "@/lib/spec-summary";
import { Check, LinesInput, NumberInput, SearchPicker, Toggles } from "./pickers";

const REQUIRABLE: FieldKey[] = ["email", "first_name", "last_name", "job_title", "company", "domain", "phone", "country", "state", "city", "postal_code", "employees", "industry", "lead_date", "consent_date", "asset", "lead_id"];

const INDUSTRY_OPTIONS = INDUSTRIES.map((s) => ({ code: s as string, name: INDUSTRY_LABELS[s] })).sort((a, b) => a.name.localeCompare(b.name));

export function SpecEditor({ value, onChange, compact, inCampaign, lists }: { value: Spec; onChange: (s: Spec) => void; compact?: boolean; inCampaign?: boolean; lists?: ReactNode }) {
  const set = (part: Partial<Spec>) => onChange({ ...value, ...part });
  const states = STATE_OPTIONS.filter((s) => value.countries.includes(s.country)).map((s) => ({ code: s.code, name: s.name }));
  return (
    <div className="border-t border-line">
      <Group title="Job" summary={[...names(value.seniorities, (x) => SENIORITY_LABELS[x as "vp"]).split("|"), names(value.functions, (x) => FUNCTION_LABELS[x as "it"])].filter(Boolean).join(". ") || "Any job"} open>
        <Row label="Level" hint="Read from the job title. Unclear titles are shown to you instead of being guessed.">
          <Toggles label="Level" options={SENIORITIES.map((s) => ({ key: s, label: SENIORITY_LABELS[s] }))} value={value.seniorities} onChange={(seniorities) => set({ seniorities })} />
        </Row>
        <Row label="Department">
          <Toggles label="Department" options={JOB_FUNCTIONS.map((s) => ({ key: s, label: FUNCTION_LABELS[s] }))} value={value.functions} onChange={(functions) => set({ functions })} />
        </Row>
        <Row label="Accepted titles" hint="One per line. If you list titles, a lead needs one of them. Abbreviations such as VP and CIO are understood." htmlFor="titles-in">
          <LinesInput id="titles-in" placeholder={"IT Manager\nHead of Infrastructure"} value={value.titleInclude} onChange={(titleInclude) => set({ titleInclude })} />
        </Row>
        <Row label="Refused titles" hint="One per line. Words count wherever they appear in the title." htmlFor="titles-out">
          <LinesInput id="titles-out" placeholder={"Student\nConsultant"} value={value.titleExclude} onChange={(titleExclude) => set({ titleExclude })} />
        </Row>
      </Group>

      <Group title="Place" summary={[names(value.countries, countryName), names(value.states, stateName), value.excludeCountries.length ? `not ${names(value.excludeCountries, countryName)}` : ""].filter(Boolean).join(". ") || "Any country"} open={!compact || value.countries.length > 0}>
        <Row label="Countries">
          <SearchPicker label="Countries" placeholder="Type a country" options={COUNTRY_OPTIONS} value={value.countries} onChange={(countries) => set({ countries, states: value.states.filter((s) => countries.includes(s.slice(0, 2))) })} shortcuts={REGIONS} />
        </Row>
        {states.length > 0 && (
          <Row label="States" hint="Leave empty for the whole country.">
            <SearchPicker label="States" placeholder="Type a state or province" options={states} value={value.states} onChange={(v) => set({ states: v })} />
          </Row>
        )}
        <Row label="Refused countries">
          <SearchPicker label="Refused countries" placeholder="Type a country" options={COUNTRY_OPTIONS} value={value.excludeCountries} onChange={(excludeCountries) => set({ excludeCountries })} />
        </Row>
      </Group>

      <Group title="Company" summary={[value.employeesMin !== null || value.employeesMax !== null ? sizeText(value) : "", names(value.industries, (x) => INDUSTRY_LABELS[x as "retail"]), value.perCompany !== null ? `at most ${value.perCompany} leads per company` : ""].filter(Boolean).join(". ") || "Any company"} open={!compact}>
        <Row label="Employees" hint="A lead whose size range only partly fits is shown to you.">
          <div className="flex items-center gap-3">
            <NumberInput label="Smallest number of employees" placeholder="From" value={value.employeesMin} onChange={(employeesMin) => set({ employeesMin })} className="max-w-36" />
            <span className="text-muted">to</span>
            <NumberInput label="Largest number of employees" placeholder="Any" value={value.employeesMax} onChange={(employeesMax) => set({ employeesMax })} className="max-w-36" />
          </div>
        </Row>
        <Row label="Leads per company" hint="The most leads the client takes from one company, counted over all deliveries of the campaign." htmlFor="per-company">
          <NumberInput id="per-company" placeholder="No limit" value={value.perCompany} onChange={(perCompany) => set({ perCompany })} className="max-w-36" />
        </Row>
        <Row label="Industries">
          <SearchPicker label="Industries" placeholder="Any industry" options={INDUSTRY_OPTIONS} value={value.industries} onChange={(v) => set({ industries: v as Spec["industries"] })} />
        </Row>
        <Row label="Refused industries">
          <SearchPicker label="Refused industries" placeholder="None" options={INDUSTRY_OPTIONS} value={value.excludeIndustries} onChange={(v) => set({ excludeIndustries: v as Spec["excludeIndustries"] })} />
        </Row>
      </Group>

      {lists && (
        <Group title="Account and do-not-send lists" summary="Target accounts, customers, competitors, opt-outs">
          {lists}
        </Group>
      )}

      <Group title="Contact data" summary={`${value.required.length} required fields. ${value.businessEmail ? "Business email only" : "Any email"}`}>
        <Row label="Required fields" hint="A lead fails when one of these is empty.">
          <Toggles label="Required fields" options={REQUIRABLE.map((f) => ({ key: f, label: FIELD_LABELS[f] }))} value={value.required} onChange={(required) => set({ required })} />
        </Row>
        <Row label="Email">
          <div className="grid gap-2">
            <Check checked={value.businessEmail} onChange={(businessEmail) => set({ businessEmail })} hint="Gmail, Yahoo, Outlook.com and other personal providers fail.">
              Business addresses only
            </Check>
            <label className="mt-1 grid gap-1.5">
              <span>Shared inboxes such as info@ or sales@</span>
              <select className="field max-w-64" value={value.sharedInbox} onChange={(e) => set({ sharedInbox: e.target.value as Spec["sharedInbox"] })}>
                <option value="fail">Fail</option>
                <option value="check">Show them to me</option>
                <option value="allow">Accept</option>
              </select>
            </label>
          </div>
        </Row>
        <Row label="Phone">
          <div className="grid gap-2">
            <Check checked={value.checkPhone} onChange={(checkPhone) => set({ checkPhone })} hint="Checks that the number can exist in its country. It does not call anyone.">
              Phone numbers must be possible
            </Check>
            <Check checked={value.phoneMatchesCountry} onChange={(phoneMatchesCountry) => set({ phoneMatchesCountry })}>
              Show me numbers from another country than the lead
            </Check>
          </div>
        </Row>
      </Group>

      <Group title="Duplicates and age" summary={[value.duplicateDays === null ? "Duplicates within the file only" : value.duplicateDays === 0 ? "Never the same person twice" : `Same person again after ${value.duplicateDays} days`, value.maxAgeDays ? `leads up to ${value.maxAgeDays} days old` : ""].filter(Boolean).join(". ")}>
        <Row label="Same person again">
          <div className="grid gap-3">
            <select aria-label="Same person again" className="field max-w-80" value={value.duplicateDays === null ? "file" : value.duplicateDays === 0 ? "never" : "days"} onChange={(e) => set({ duplicateDays: e.target.value === "file" ? null : e.target.value === "never" ? 0 : 90 })}>
              <option value="days">Allowed after a number of days</option>
              <option value="never">Never allowed</option>
              <option value="file">Only look inside each file</option>
            </select>
            {value.duplicateDays !== null && value.duplicateDays > 0 && (
              <label className="flex items-center gap-3">
                <span>After</span>
                <NumberInput value={value.duplicateDays} onChange={(d) => set({ duplicateDays: d ?? 90 })} className="max-w-24" label="Days until the same person is allowed again" />
                <span>days</span>
              </label>
            )}
            {value.duplicateDays !== null && inCampaign && (
              <Check checked={value.duplicateScope === "client"} onChange={(on) => set({ duplicateScope: on ? "client" : "campaign" })}>
                Look at every campaign for this client, not only this one
              </Check>
            )}
          </div>
        </Row>
        <Row label="Oldest lead" hint="In days, from the lead date column." htmlFor="max-age">
          <NumberInput id="max-age" placeholder="No limit" value={value.maxAgeDays} onChange={(maxAgeDays) => set({ maxAgeDays })} className="max-w-36" />
        </Row>
      </Group>

      <Group title="Questions" summary={value.questions.length ? `${value.questions.length} ${value.questions.length === 1 ? "question" : "questions"}` : "No questions"} open={!compact && value.questions.length > 0}>
        <div className="grid gap-5">
          {value.questions.map((q, i) => {
            const change = (part: Partial<typeof q>) => set({ questions: value.questions.map((x, j) => (j === i ? { ...x, ...part } : x)) });
            return (
              <fieldset key={q.id} className="grid gap-3 border border-line p-4">
                <legend className="px-1 text-sm text-muted">Question {i + 1}</legend>
                <label className="grid gap-1.5">
                  <span className="font-semibold">Column name or question</span>
                  <input className="field" value={q.label} maxLength={200} placeholder="When do you plan to buy?" onChange={(e) => change({ label: e.target.value })} />
                </label>
                <div className="grid gap-1.5">
                  <label className="font-semibold" htmlFor={`accepted-${q.id}`}>
                    Accepted answers
                  </label>
                  <p className="-mt-1 text-sm text-muted">One per line. Leave empty to accept any answer.</p>
                  <LinesInput id={`accepted-${q.id}`} placeholder={"Within 3 months\nWithin 6 months"} value={q.accepted} onChange={(accepted) => change({ accepted: accepted.slice(0, 50) })} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Check checked={q.required} onChange={(required) => change({ required })}>
                    An answer is required
                  </Check>
                  <Button look="quiet" size="sm" onClick={() => set({ questions: value.questions.filter((x) => x.id !== q.id) })}>
                    Remove question
                  </Button>
                </div>
              </fieldset>
            );
          })}
          {value.questions.length < 20 && (
            <Button look="plain" size="sm" className="w-fit" onClick={() => set({ questions: [...value.questions, { id: Math.random().toString(36).slice(2, 10), label: "", required: true, accepted: [] }] })}>
              Add a question
            </Button>
          )}
        </div>
      </Group>
    </div>
  );
}

function Group({ title, summary, open, children }: { title: string; summary: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex list-none items-baseline gap-4 py-4 hover:bg-wash">
        <svg viewBox="0 0 12 12" className="size-3 shrink-0 self-center transition-transform group-open:rotate-90" aria-hidden="true">
          <path d="m3.500 1.500 5 4.500-5 4.500" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <span className="grid min-w-0 flex-1 gap-x-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <span className="font-head text-lg font-bold">{title}</span>
          <span className="truncate self-center text-sm text-muted">{summary}</span>
        </span>
      </summary>
      <div className="grid gap-6 pt-1 pb-7 sm:pl-7">{children}</div>
    </details>
  );
}
export function Row({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid gap-x-6 gap-y-2 md:grid-cols-[11.250rem_minmax(0,1fr)]">
      <div>
        {htmlFor ? (
          <label htmlFor={htmlFor} className="font-semibold">
            {label}
          </label>
        ) : (
          <p className="font-semibold">{label}</p>
        )}
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Empty questions are dropped when the spec is used. */
export const cleanSpec = (s: Spec): Spec => ({ ...s, questions: s.questions.filter((q) => q.label.trim()) });
