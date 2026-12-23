import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { companyKey, nearCompany } from "./company";
import { cleanDomain, cleanEmail, isFreeMailbox, isSharedInbox, parseEmail, registrable, suggestEmail } from "./email";
import { countryName, parseCountry, parseState, stateName } from "./places";
import { isBlank, list, plain, quote, tidy } from "./text";
import { readTitle, titleContains } from "./title";
import {
  FIELD_LABELS,
  FIELDS,
  FUNCTION_LABELS,
  INDUSTRY_LABELS,
  SENIORITY_LABELS,
  type CheckContext,
  type CheckedLead,
  type CheckResult,
  type CheckSummary,
  type FieldKey,
  type Finding,
  type Fix,
  type Lead,
  type LeadKeys,
  type MatchList,
  type RuleCode,
  type Severity,
} from "./types";
import { detectDateOrder, isoDate, parseDate, parseEmployees, rangeText, readIndustry, splitName, testEntry, tidyName } from "./values";

const DAY = 86_400_000;

interface Working {
  lead: Lead;
  findings: Finding[];
  fixes: Fix[];
  keys: LeadKeys;
  domain: string | null;
  title: CheckedLead["title"];
}

export function checkLeads(input: Lead[], context: CheckContext): CheckResult {
  const now = context.now ?? new Date();
  const fingerprint = context.fingerprint ?? ((k: string) => k);
  const detected = detectDateOrder(input.flatMap((l) => [l.fields.lead_date ?? "", l.fields.consent_date ?? ""]));
  const dateOrder = detected ?? context.dateOrder ?? "mdy";

  const working = input.map((lead) => checkOne(lead, context, now, dateOrder, detected !== null || context.dateOrder !== undefined, fingerprint));

  // Rules that compare leads with each other run last, in file order.
  const seen = new Map<string, number>();
  const delivered = new Map<string, Date>();
  for (const past of context.history ?? []) {
    for (const key of [past.keys.email && `e:${past.keys.email}`, past.keys.person && `p:${past.keys.person}`]) {
      if (key && (!delivered.has(key) || delivered.get(key)! < past.deliveredAt)) delivered.set(key, past.deliveredAt);
    }
  }
  const companies = new CompanyCounter();
  for (const past of context.history ?? []) if (past.counts) companies.add(past.keys);

  const results: CheckedLead[] = [];
  for (const w of working) {
    const { spec } = context;
    const personKeys = [w.keys.email && `e:${w.keys.email}`, !w.keys.email && w.keys.person && `p:${w.keys.person}`].filter(Boolean) as string[];
    for (const key of personKeys) {
      const first = seen.get(key);
      if (first !== undefined) add(w, "duplicate_in_file", "fail", "email", `Same person as row ${first}.`);
      else seen.set(key, w.lead.row);
    }
    if (spec.duplicateDays !== null) {
      const key = personKeys.find((k) => delivered.has(k));
      if (key) {
        const when = delivered.get(key)!;
        const days = Math.floor((now.getTime() - when.getTime()) / DAY);
        if (spec.duplicateDays === 0 || days <= spec.duplicateDays) {
          add(w, "duplicate_delivered", "fail", "email", `Already delivered on ${isoDate(when)}${spec.duplicateDays ? `. The spec looks back ${spec.duplicateDays} days` : ""}.`);
        }
      }
    }

    const allowance = context.allowances?.get(w.lead.row);
    const isAllowed = (f: Finding) => Boolean(allowance?.rules.includes(f.rule));
    const blocked = w.findings.some((f) => f.severity === "fail" && !isAllowed(f));
    if (spec.perCompany !== null && !blocked) {
      const used = companies.count(w.keys);
      if (used >= spec.perCompany) {
        add(w, "company_limit", "fail", "company", `${w.lead.fields.company ? quote(w.lead.fields.company) : "This company"} already has ${used} ${used === 1 ? "lead" : "leads"}. The limit is ${spec.perCompany}.`);
        if (isAllowed({ rule: "company_limit", severity: "fail", message: "" })) companies.add(w.keys);
      } else companies.add(w.keys);
    }

    const active = w.findings.filter((f) => !isAllowed(f));
    const allowed = w.findings.filter(isAllowed);
    results.push({
      row: w.lead.row,
      lead: w.lead,
      findings: active,
      allowed,
      fixes: w.fixes,
      keys: w.keys,
      title: w.title,
      verdict: active.some((f) => f.severity === "fail") ? "fail" : active.length ? "check" : "pass",
    });
  }
  return { leads: results, summary: summarise(results), dateOrder: detected };
}

export function summarise(leads: Pick<CheckedLead, "verdict" | "findings" | "fixes">[]): CheckSummary {
  const summary: CheckSummary = { total: leads.length, pass: 0, check: 0, fail: 0, byRule: [], fixes: 0 };
  const counts = new Map<string, { rule: RuleCode; severity: Severity; count: number }>();
  for (const lead of leads) {
    summary[lead.verdict]++;
    summary.fixes += lead.fixes.length;
    for (const key of new Set(lead.findings.map((f) => `${f.rule}:${f.severity}`))) {
      const [rule, severity] = key.split(":") as [RuleCode, Severity];
      const entry = counts.get(key) ?? { rule, severity, count: 0 };
      entry.count++;
      counts.set(key, entry);
    }
  }
  summary.byRule = [...counts.values()].sort((a, b) => b.count - a.count || a.rule.localeCompare(b.rule));
  return summary;
}

/** Counts leads per company, treating a domain and a name seen together as one company. */
class CompanyCounter {
  private group = new Map<string, number>();
  private counts: number[] = [];
  private parent: number[] = [];
  private find(i: number): number {
    while (this.parent[i] !== i) i = this.parent[i] = this.parent[this.parent[i]!]!;
    return i;
  }
  private groups(keys: LeadKeys): number[] {
    return [keys.domain && `d:${keys.domain}`, keys.company && `c:${keys.company}`].flatMap((k) => (k && this.group.has(k) ? [this.find(this.group.get(k)!)] : []));
  }
  count(keys: LeadKeys): number {
    return [...new Set(this.groups(keys))].reduce((n, g) => n + this.counts[g]!, 0);
  }
  add(keys: LeadKeys) {
    const names = [keys.domain && `d:${keys.domain}`, keys.company && `c:${keys.company}`].filter(Boolean) as string[];
    if (!names.length) return;
    const known = [...new Set(this.groups(keys))];
    let target = known[0];
    if (target === undefined) {
      target = this.parent.length;
      this.parent.push(target);
      this.counts.push(0);
    }
    for (const other of known.slice(1)) {
      this.parent[other] = target;
      this.counts[target]! += this.counts[other]!;
    }
    this.counts[target]!++;
    for (const n of names) if (!this.group.has(n)) this.group.set(n, target);
  }
}

function add(w: Working, rule: RuleCode, severity: Severity, field: FieldKey | string, message: string, suggestion?: string) {
  w.findings.push({ rule, severity, field, message, ...(suggestion ? { suggestion } : {}) });
}

function set(w: Working, field: FieldKey, to: string, why: string) {
  const from = w.lead.fields[field] ?? "";
  if (from === to) return;
  w.fixes.push({ field, from, to, why });
  w.lead.fields[field] = to;
}

export function keysFor(fields: Lead["fields"], fingerprint: (k: string) => string): LeadKeys {
  const email = fields.email && parseEmail(fields.email) ? fields.email : null;
  const mailDomain = email ? parseEmail(email)!.domain : null;
  const site = fields.domain ? cleanDomain(fields.domain) : null;
  const domain = site && !isFreeMailbox(site) ? registrable(site) : mailDomain && !isFreeMailbox(mailDomain) ? registrable(mailDomain) : null;
  const company = fields.company ? companyKey(fields.company) : "";
  const person = plain(`${fields.first_name ?? ""} ${fields.last_name ?? ""}`);
  return {
    email: email && fingerprint(`email:${email}`),
    domain: domain && fingerprint(`domain:${domain}`),
    company: company ? fingerprint(`company:${company}`) : null,
    person: person.includes(" ") && company ? fingerprint(`person:${person}|${company}`) : null,
  };
}

function checkOne(source: Lead, context: CheckContext, now: Date, dateOrder: "mdy" | "dmy", orderKnown: boolean, fingerprint: (k: string) => string): Working {
  const { spec } = context;
  const lead: Lead = { row: source.row, fields: {}, answers: { ...source.answers }, extra: source.extra };
  const w: Working = { lead, findings: [], fixes: [], keys: { email: null, domain: null, company: null, person: null }, domain: null, title: null };
  for (const field of FIELDS) {
    const value = tidy(source.fields[field]);
    if (!isBlank(value)) lead.fields[field] = value;
  }
  const f = lead.fields;

  // Names
  if (f.full_name && (!f.first_name || !f.last_name)) {
    const { first, last } = splitName(f.full_name);
    if (first && !f.first_name) set(w, "first_name", first, "Taken from the full name");
    if (last && !f.last_name) set(w, "last_name", last, "Taken from the full name");
  }
  for (const field of ["first_name", "last_name"] as const) if (f[field]) set(w, field, tidyName(f[field]), "Capital letters");

  // Email
  let mailDomain: string | null = null;
  if (f.email) {
    const cleaned = cleanEmail(f.email);
    const parsed = parseEmail(cleaned);
    if (!parsed) add(w, "email_format", "fail", "email", `${quote(f.email)} is not a valid email address.`);
    else {
      if (cleaned !== f.email.toLowerCase()) set(w, "email", cleaned, "Removed extra characters");
      else if (cleaned !== f.email) f.email = cleaned;
      mailDomain = parsed.domain;
      const better = suggestEmail(parsed.local, parsed.domain);
      if (better) add(w, "email_typo", "check", "email", `${quote(parsed.domain)} looks like a typing mistake.`, better);
      if (isFreeMailbox(parsed.domain)) {
        if (spec.businessEmail) add(w, "email_free", "fail", "email", `${parsed.domain} is a personal mailbox. The spec asks for a business email.`);
      } else if (context.disposableDomains && (context.disposableDomains.has(parsed.domain) || context.disposableDomains.has(registrable(parsed.domain)))) {
        add(w, "email_disposable", "fail", "email", `${parsed.domain} gives out temporary addresses.`);
      }
      if (spec.sharedInbox !== "allow" && isSharedInbox(parsed.local)) add(w, "email_shared", spec.sharedInbox, "email", `${quote(`${parsed.local}@`)} is usually a shared inbox, not one person.`);
    }
  }

  const test = testEntry(f.first_name ?? "", f.last_name ?? "", f.email ?? "");
  if (test) add(w, "test_entry", test === "certain" ? "fail" : "check", "first_name", `${quote([f.first_name, f.last_name].filter(Boolean).join(" ") || f.email || "")} does not look like a real person's entry.`);

  // Country and state
  let country: string | null = null;
  if (f.country) {
    country = parseCountry(f.country);
    const wanted = spec.countries.length > 0 || spec.excludeCountries.length > 0;
    if (!country) {
      if (wanted) add(w, "country", "check", "country", `Could not tell which country ${quote(f.country)} is.`);
    } else {
      set(w, "country", countryName(country), "Country name");
      if (spec.excludeCountries.includes(country)) add(w, "country", "fail", "country", `${countryName(country)} is excluded.`);
      else if (spec.countries.length && !spec.countries.includes(country)) add(w, "country", "fail", "country", `${countryName(country)} is not a target country.`);
    }
  } else if (spec.countries.length && !spec.required.includes("country")) add(w, "country", "check", "country", "The country is empty, so it cannot be compared with the spec.");
  if (f.state) {
    const state = parseState(f.state, country);
    if (state) set(w, "state", stateName(state), "State name");
    if (spec.states.length) {
      const inScope = !country || spec.states.some((s) => s.startsWith(`${country}-`));
      if (state && !spec.states.includes(state) && inScope) add(w, "state", "fail", "state", `${stateName(state)} is not a target state.`);
      else if (!state && inScope) add(w, "state", "check", "state", `Could not tell which state ${quote(f.state)} is.`);
    }
  } else if (spec.states.length && country && spec.states.some((s) => s.startsWith(`${country}-`)) && !spec.required.includes("state")) add(w, "state", "check", "state", "The state is empty, so it cannot be compared with the spec.");

  // Phone
  if (f.phone && (spec.checkPhone || spec.phoneMatchesCountry)) {
    const text = f.phone.replace(/^'+/, "").replace(/^00(?=[1-9])/, "+");
    const phone = parsePhoneNumberFromString(text, (country ?? undefined) as CountryCode | undefined) ?? (/^[1-9]\d{10,14}$/.test(text.replace(/\D/g, "")) ? parsePhoneNumberFromString(`+${text.replace(/\D/g, "")}`) : undefined);
    if (!phone || !phone.isValid()) {
      const digits = text.replace(/\D/g, "");
      const sure = digits.length < 7 || /^(\d)\1+$/.test(digits) || Boolean(country) || text.startsWith("+");
      if (spec.checkPhone) add(w, "phone", sure ? "fail" : "check", "phone", sure ? `${quote(f.phone)} is not a valid phone number${country ? ` for ${countryName(country)}` : ""}.` : `${quote(f.phone)} has no country, so it cannot be checked.`);
    } else {
      const formatted = phone.formatInternational();
      if (formatted.replace(/\D/g, "") !== f.phone.replace(/\D/g, "") || f.phone.startsWith("'")) set(w, "phone", formatted, "International format");
      else f.phone = formatted;
      if (spec.phoneMatchesCountry && country && phone.country && phone.country !== country) add(w, "phone_country", "check", "phone", `The number is from ${countryName(phone.country)}, the lead is in ${countryName(country)}.`);
    }
  }

  // Job title
  if (f.job_title) {
    const reading = readTitle(f.job_title);
    w.title = { seniority: reading.seniority, functions: reading.functions };
    const excluded = spec.titleExclude.find((t) => titleContains(reading.text, t));
    const included = spec.titleInclude.find((t) => titleContains(reading.text, t));
    if (excluded) add(w, "title_excluded", "fail", "job_title", `${quote(f.job_title)} matches the excluded title ${quote(excluded)}.`);
    else if (!included) {
      const byLevel = spec.seniorities.length > 0;
      const byFunction = spec.functions.length > 0;
      if (spec.titleInclude.length && !byLevel && !byFunction) add(w, "title", "fail", "job_title", `${quote(f.job_title)} does not match any title on the list.`);
      if (byLevel) {
        const wanted = list(spec.seniorities.map((s) => SENIORITY_LABELS[s]));
        const matches = reading.seniority !== null && spec.seniorities.includes(reading.seniority);
        if (reading.doubt) add(w, "seniority", "check", "job_title", `${quote(f.job_title)}: ${reading.doubt}. The spec asks for ${wanted}.`);
        else if (!matches) add(w, "seniority", "fail", "job_title", `${quote(f.job_title)} reads as ${reading.seniority ? SENIORITY_LABELS[reading.seniority] : "no clear level"}. The spec asks for ${wanted}.`);
      }
      if (byFunction) {
        const wanted = list(spec.functions.map((s) => FUNCTION_LABELS[s]));
        if (!reading.functions.length) add(w, "job_function", "check", "job_title", `Could not tell the job function from ${quote(f.job_title)}. The spec asks for ${wanted}.`);
        else if (!reading.functions.some((x) => spec.functions.includes(x))) add(w, "job_function", "fail", "job_title", `${quote(f.job_title)} reads as ${list(reading.functions.map((x) => FUNCTION_LABELS[x]), "and")}. The spec asks for ${wanted}.`);
      }
    }
  }

  // Company size
  const { employeesMin: min, employeesMax: max } = spec;
  if (f.employees) {
    const range = parseEmployees(f.employees);
    if (range?.repaired) set(w, "employees", range.repaired, "A spreadsheet had turned the range into a date");
    if (min !== null || max !== null) {
      const low = min ?? 1;
      const high = max ?? Number.POSITIVE_INFINITY;
      if (!range) add(w, "employees", "check", "employees", `Could not read ${quote(f.employees)} as a company size.`);
      else if (range.max < low || range.min > high) add(w, "employees", "fail", "employees", `${quote(f.employees)} employees. The spec asks for ${rangeText(min, max)}.`);
      else if (range.min < low || range.max > high) add(w, "employees", "check", "employees", `${quote(f.employees)} only partly fits ${rangeText(min, max)}.`);
    }
  } else if ((min !== null || max !== null) && !spec.required.includes("employees")) add(w, "employees", "check", "employees", "The company size is empty, so it cannot be compared with the spec.");

  // Industry
  if (spec.industries.length || spec.excludeIndustries.length) {
    if (!f.industry) {
      if (!spec.required.includes("industry")) add(w, "industry", "check", "industry", "The industry is empty, so it cannot be compared with the spec.");
    } else {
      const found = readIndustry(f.industry);
      const banned = found.find((i) => spec.excludeIndustries.includes(i));
      if (!found.length) add(w, "industry", "check", "industry", `Could not place ${quote(f.industry)} in an industry group.`);
      else if (banned) add(w, "industry", "fail", "industry", `${quote(f.industry)} is excluded (${INDUSTRY_LABELS[banned]}).`);
      else if (spec.industries.length && !found.some((i) => spec.industries.includes(i))) add(w, "industry", "fail", "industry", `${quote(f.industry)} is not a target industry.`);
    }
  }

  // Dates
  readDate(w, "lead_date", dateOrder, orderKnown, now, (date, ambiguous) => {
    if (spec.maxAgeDays === null) return;
    const age = Math.floor((now.getTime() - date.getTime()) / DAY);
    if (age > spec.maxAgeDays) add(w, "lead_age", ambiguous ? "check" : "fail", "lead_date", `The lead is ${age} days old. The limit is ${spec.maxAgeDays}.`);
  }, () => spec.maxAgeDays !== null && add(w, "lead_age", "check", "lead_date", f.lead_date ? `Could not read ${quote(f.lead_date)} as a date.` : "The lead date is empty, so its age cannot be checked."), spec.required.includes("lead_date"));
  readDate(w, "consent_date", dateOrder, orderKnown, now, () => {}, () => f.consent_date && add(w, "consent", "check", "consent_date", `Could not read ${quote(f.consent_date)} as a date.`), true);

  // Questions
  for (const q of spec.questions) {
    const answer = tidy(source.answers[q.id]);
    if (isBlank(answer)) {
      if (q.required) add(w, "answer", "fail", q.id, `No answer to ${quote(q.label)}.`);
    } else if (q.accepted.length && !q.accepted.some((a) => plain(a) === plain(answer))) add(w, "answer", "fail", q.id, `${quote(answer)} is not an accepted answer to ${quote(q.label)}.`);
  }

  // Lists
  const domains = [...new Set([f.domain ? cleanDomain(f.domain) : null, mailDomain].filter((d): d is string => Boolean(d) && !isFreeMailbox(d!)).map(registrable))];
  const company = f.company ? companyKey(f.company) : "";
  for (const listed of context.exclusions ?? []) {
    const hit = matchExclusion(listed, f.email ?? null, domains, company);
    if (hit) add(w, "do_not_contact", "fail", hit.field, `${quote(hit.value)} is on ${quote(listed.name)}.`);
  }
  if (context.targetAccounts) {
    const t = context.targetAccounts;
    const direct = domains.some((d) => t.domains.has(d)) || (company !== "" && t.companies.has(company));
    if (!direct) {
      const near = company ? nearest(t, company) : null;
      if (near) add(w, "account_near_match", "check", "company", `${quote(f.company!)} is not on the target account list, but ${quote(near)} is. Confirm they are the same company.`, near);
      else if (!company && !domains.length) add(w, "not_target_account", "fail", "company", "There is no company or business email to compare with the target account list.");
      else add(w, "not_target_account", "fail", "company", `${quote(f.company ?? domains[0]!)} is not on the target account list.`);
    }
  }

  for (const field of spec.required) {
    if (field === "full_name" ? !f.full_name && !(f.first_name && f.last_name) : !f[field]) add(w, "missing_field", "fail", field, `${FIELD_LABELS[field]} is empty.`);
  }

  w.keys = keysFor(f, fingerprint);
  return w;
}

function readDate(w: Working, field: "lead_date" | "consent_date", order: "mdy" | "dmy", orderKnown: boolean, now: Date, found: (d: Date, ambiguous: boolean) => void, unreadable: () => unknown, optional: boolean) {
  const raw = w.lead.fields[field];
  if (!raw) {
    if (!optional) unreadable();
    return;
  }
  const parsed = parseDate(raw, order);
  if (!parsed) {
    unreadable();
    return;
  }
  const ambiguous = parsed.ambiguous && !orderKnown;
  if (parsed.date.getTime() > now.getTime() + 2 * DAY) {
    add(w, field === "lead_date" ? "lead_age" : "consent", "check", field, `${quote(raw)} is in the future.`);
    return;
  }
  if (!ambiguous) set(w, field, isoDate(parsed.date), "Date format");
  found(parsed.date, ambiguous);
}

export function matchExclusion(listed: MatchList, email: string | null, domains: string[], company: string): { field: FieldKey; value: string } | null {
  if (email && listed.emails.has(email)) return { field: "email", value: email };
  const domain = domains.find((d) => listed.domains.has(d));
  if (domain) return { field: "email", value: domain };
  if (company && listed.companies.has(company)) return { field: "company", value: listed.labels.get(company) ?? company };
  return null;
}

const nearIndex = new WeakMap<MatchList, Map<string, string[]>>();
/** Near matches only compare names that share their first three letters, which keeps large lists fast. */
function nearest(target: MatchList, company: string): string | null {
  let index = nearIndex.get(target);
  if (!index) {
    index = new Map();
    for (const key of target.companies) {
      const bucket = key.replace(/ /g, "").slice(0, 3);
      index.set(bucket, [...(index.get(bucket) ?? []), key]);
    }
    nearIndex.set(target, index);
  }
  for (const key of index.get(company.replace(/ /g, "").slice(0, 3)) ?? []) if (nearCompany(company, key)) return target.labels.get(key) ?? key;
  return null;
}
