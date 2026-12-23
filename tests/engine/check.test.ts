import { describe, expect, it } from "vitest";
import { activeRules } from "@/engine/rules";
import { backtest } from "@/engine/backtest";
import { checkLeads } from "@/engine/check";
import { buildList, rowsFromText } from "@/engine/lists";
import { findReportColumns, judgeRefusal, matchReport, readReason } from "@/engine/refusals";
import { specSchema, type CheckContext, type Lead, type RuleCode, type Spec } from "@/engine/types";

const now = new Date("2026-12-20T12:00:00Z");
let row = 0;
function lead(fields: Lead["fields"], answers: Lead["answers"] = {}): Lead {
  row++;
  return { row, fields: { email: `p${row}@acme${row}.com`, first_name: "Jo", last_name: `Smith${"abcdefghij"[row % 10]}`, job_title: "IT Director", company: `Acme ${row}`, ...fields }, answers, extra: {} };
}
function run(leads: Lead[], spec: Partial<Spec> = {}, context: Partial<CheckContext> = {}) {
  return checkLeads(leads, { spec: specSchema.parse(spec), now, ...context });
}
const rules = (r: ReturnType<typeof run>, i = 0) => r.leads[i]!.findings.map((f) => `${f.severity}:${f.rule}`);

describe("single-lead rules", () => {
  it("passes a clean lead", () => {
    const r = run([lead({ phone: "+44 20 7183 8750", country: "UK" })], { countries: ["GB"] });
    expect(r.leads[0]!.verdict).toBe("pass");
    expect(r.leads[0]!.lead.fields.country).toBe("United Kingdom");
  });
  const cases: [string, Lead["fields"], Partial<Spec>, string][] = [
    ["empty required field", { company: "N/A" }, {}, "fail:missing_field"],
    ["broken email", { email: "jo@@acme" }, {}, "fail:email_format"],
    ["personal email", { email: "jo@gmail.com" }, {}, "fail:email_free"],
    ["shared inbox", { email: "info@acme.com" }, {}, "check:email_shared"],
    ["mistyped email", { email: "jo@acme.con" }, {}, "check:email_typo"],
    ["country outside", { country: "France" }, { countries: ["US"] }, "fail:country"],
    ["excluded country", { country: "Russia" }, { excludeCountries: ["RU"] }, "fail:country"],
    ["unknown country", { country: "Atlantis" }, { countries: ["US"] }, "check:country"],
    ["empty country", {}, { countries: ["US"] }, "check:country"],
    ["state outside", { country: "US", state: "TX" }, { countries: ["US"], states: ["US-CA"] }, "fail:state"],
    ["excluded title", { job_title: "Student Intern" }, { titleExclude: ["Intern"] }, "fail:title_excluded"],
    ["title not listed", { job_title: "Accountant" }, { titleInclude: ["IT Manager"] }, "fail:title"],
    ["too junior", { job_title: "IT Manager" }, { seniorities: ["director", "vp", "c_level"] }, "fail:seniority"],
    ["unclear level", { job_title: "Security Lead" }, { seniorities: ["manager"] }, "check:seniority"],
    ["wrong function", { job_title: "Marketing Director" }, { functions: ["it"] }, "fail:job_function"],
    ["unclear function", { job_title: "Regional Director" }, { functions: ["it"] }, "check:job_function"],
    ["too small", { employees: "11-50" }, { employeesMin: 100 }, "fail:employees"],
    ["partly in range", { employees: "51-200" }, { employeesMin: 100 }, "check:employees"],
    ["wrong industry", { industry: "Higher Education" }, { industries: ["healthcare"] }, "fail:industry"],
    ["unknown industry", { industry: "Zorbing" }, { industries: ["healthcare"] }, "check:industry"],
    ["invalid phone", { phone: "123", country: "US" }, {}, "fail:phone"],
    ["phone without country", { phone: "555 267 1000" }, {}, "check:phone"],
    ["phone from elsewhere", { phone: "+44 20 7183 8750", country: "US" }, { phoneMatchesCountry: true }, "check:phone_country"],
    ["old lead", { lead_date: "2026-01-01" }, { maxAgeDays: 90 }, "fail:lead_age"],
    ["future lead", { lead_date: "2027-05-01" }, { maxAgeDays: 90 }, "check:lead_age"],
    ["test entry", { first_name: "Test", last_name: "Test" }, {}, "fail:test_entry"],
  ];
  it.each(cases)("%s", (_, fields, spec, expected) => expect(rules(run([lead(fields)], spec))).toContain(expected));

  it("does not report the same problem twice", () => {
    expect(rules(run([lead({ email: "" })]))).toEqual(["fail:missing_field"]);
    expect(rules(run([lead({ country: "" })], { required: ["country"], countries: ["US"] }))).toEqual(["fail:missing_field"]);
  });
  it("lets a listed title in, whatever its level", () => {
    expect(run([lead({ job_title: "Network Administrator" })], { titleInclude: ["Network Administrator"], seniorities: ["director"], functions: ["it"] }).leads[0]!.verdict).toBe("pass");
  });
  it("checks answers", () => {
    const spec = { questions: [{ id: "q", label: "Planning a purchase?", required: true, accepted: ["Yes", "Within 6 months"] }] };
    expect(run([lead({}, { q: "within 6 months" })], spec).leads[0]!.verdict).toBe("pass");
    expect(rules(run([lead({}, { q: "No" })], spec))).toEqual(["fail:answer"]);
    expect(rules(run([lead({})], spec))).toEqual(["fail:answer"]);
  });
  it("uses the whole column to read dates", () => {
    const r = run([lead({ lead_date: "01/12/2026" }), lead({ lead_date: "25/11/2026" })], { maxAgeDays: 60 });
    expect(r.dateOrder).toBe("dmy");
    expect(r.leads[0]!.lead.fields.lead_date).toBe("2026-12-01");
  });
  it("records every change it made", () => {
    const r = run([lead({ first_name: "MARIA", phone: "02071838750", country: "England" })]);
    expect(r.leads[0]!.fixes.map((f) => f.field).sort()).toEqual(["country", "first_name", "phone"]);
    expect(r.leads[0]!.lead.fields.phone).toBe("+44 20 7183 8750");
  });
  it("does not change the leads it was given", () => {
    const l = lead({ first_name: "MARIA" });
    run([l]);
    expect(l.fields.first_name).toBe("MARIA");
  });
});

describe("lists", () => {
  const accounts = buildList("Target accounts", rowsFromText("acme.com\nGlobex Corporation\nhttps://www.initech.com/about\nDeutsche Bank AG"));
  it("matches by website, email domain or company name", () => {
    const r = run([lead({ email: "a@mail.acme.com", company: "Whatever" }), lead({ company: "GLOBEX Corp." }), lead({ company: "Initech", domain: "initech.com" }), lead({ company: "Hooli" }), lead({ company: "Deutsche Bank Securities" })], {}, { targetAccounts: accounts });
    expect(r.leads.map((l) => l.verdict)).toEqual(["pass", "pass", "pass", "fail", "check"]);
    expect(r.leads[4]!.findings[0]!.suggestion).toBe("Deutsche Bank AG");
  });
  it("blocks people, domains and companies on a do-not-send list", () => {
    const list = buildList("Customers", rowsFromText("sam@hooli.com\npiedpiper.com\nRaviga Capital LLC\ngmail.com"));
    const r = run([lead({ email: "Sam@hooli.com" }), lead({ email: "x@piedpiper.com" }), lead({ company: "Raviga Capital" }), lead({ email: "other@hooli.com" })], {}, { exclusions: [list] });
    expect(r.leads.map((l) => l.verdict)).toEqual(["fail", "fail", "fail", "pass"]);
    expect(list.domains.has("gmail.com")).toBe(false);
  });
});

describe("rules across leads", () => {
  it("finds the same person twice", () => {
    const r = run([lead({ email: "jo@acme.com" }), lead({ email: "JO@acme.com " })]);
    expect(rules(r, 1)).toEqual(["fail:duplicate_in_file"]);
  });
  it("looks back only as far as the spec says", () => {
    const past = (days: number) => ({ keys: { email: "email:jo@acme.com", domain: "domain:acme.com", company: null, person: null }, deliveredAt: new Date(now.getTime() - days * 86_400_000), counts: true });
    expect(rules(run([lead({ email: "jo@acme.com" })], { duplicateDays: 90 }, { history: [past(30)] }))).toEqual(["fail:duplicate_delivered"]);
    expect(rules(run([lead({ email: "jo@acme.com" })], { duplicateDays: 90 }, { history: [past(120)] }))).toEqual([]);
    expect(rules(run([lead({ email: "jo@acme.com" })], { duplicateDays: 0 }, { history: [past(900)] }))).toEqual(["fail:duplicate_delivered"]);
    expect(rules(run([lead({ email: "jo@acme.com" })], { duplicateDays: null }, { history: [past(1)] }))).toEqual([]);
  });
  it("counts leads per company by domain or name, and skips leads that fail anyway", () => {
    const r = run(
      [
        lead({ email: "a@acme.com", company: "Acme" }),
        lead({ email: "b@acme.com", company: "Acme", job_title: "Student" }),
        lead({ email: "c@acme.com", company: "Acme Inc" }),
        lead({ email: "d@acme.co.uk", company: "Acme" }),
        lead({ email: "e@other.com", company: "Other" }),
      ],
      { perCompany: 2, titleExclude: ["Student"] },
    );
    expect(r.leads.map((l) => l.verdict)).toEqual(["pass", "fail", "pass", "fail", "pass"]);
    expect(r.leads[3]!.findings[0]!.message).toContain("already has 2 leads");
  });
  it("gives refused leads back to the company limit", () => {
    const past = (counts: boolean) => ({ keys: { email: null, domain: "domain:acme.com", company: null, person: null }, deliveredAt: now, counts });
    expect(run([lead({ email: "z@acme.com" })], { perCompany: 1 }, { history: [past(true)] }).leads[0]!.verdict).toBe("fail");
    expect(run([lead({ email: "z@acme.com" })], { perCompany: 1 }, { history: [past(false)] }).leads[0]!.verdict).toBe("pass");
  });
  it("lets a person allow a finding", () => {
    const l = lead({ email: "info@acme.com" });
    const r = run([l], {}, { allowances: new Map([[l.row, { rules: ["email_shared"], note: "Client agreed" }]]) });
    expect(r.leads[0]!.verdict).toBe("pass");
    expect(r.leads[0]!.allowed).toHaveLength(1);
  });
  it("works with hashed history keys", () => {
    const hash = (k: string) => `h(${k})`;
    const first = run([lead({ email: "jo@acme.com" })], {}, { fingerprint: hash });
    const again = run([lead({ email: "jo@acme.com" })], {}, { fingerprint: hash, history: [{ keys: first.leads[0]!.keys, deliveredAt: now, counts: true }] });
    expect(rules(again)).toEqual(["fail:duplicate_delivered"]);
  });
});

describe("refusals", () => {
  it.each([
    ["Title not relevant", "wrong_title"],
    ["Dupe", "duplicate"],
    ["Already in Salesforce", "known"],
    ["No longer with company", "left_company"],
    ["Exceeds cap of 3 per company", "over_limit"],
    ["company too small", "wrong_size"],
    ["Not on TAL", "wrong_company"],
    ["Email bounced", "bad_email"],
    ["Lead not interested", "not_interested"],
    ["Outside geo", "wrong_place"],
    ["", "other"],
    ["Meh", "other"],
  ])("reads %s as %s", (text, reason) => expect(readReason(text)).toBe(reason));

  const spec = specSchema.parse({ seniorities: ["director"], perCompany: 2 });
  const active = activeRules(spec, { targetAccounts: false, exclusions: false });
  const judged = (title: string, reason: Parameters<typeof judgeRefusal>[0]) => judgeRefusal(reason, run([lead({ job_title: title })], spec).leads[0]!, active).standing;
  it("says whether the spec backs the client", () => {
    expect(judged("IT Manager", "wrong_title")).toBe("supported");
    expect(judged("IT Director", "wrong_title")).toBe("not_supported");
    expect(judged("Security Lead", "wrong_title")).toBe("cannot_tell");
    expect(judged("IT Director", "wrong_size")).toBe("outside_spec");
    expect(judged("IT Director", "not_interested")).toBe("outside_spec");
    expect(judged("IT Director", "bad_email")).toBe("cannot_tell");
    expect(judged("IT Director", "known")).toBe("not_supported");
    expect(judged("IT Manager", "duplicate")).toBe("supported");
  });
  it("matches a report by email, lead ID or name, and skips accepted rows", () => {
    const leads = [
      { id: "1", leadId: "L-1", email: "a@x.com", name: "Ann Lee", company: "X Ltd" },
      { id: "2", leadId: "L-2", email: "b@x.com", name: "Bo Ray", company: "Y Inc" },
      { id: "3", leadId: "L-3", email: "c@x.com", name: "Cy Fox", company: "Z" },
    ];
    const base = { leadId: "", email: "", name: "", company: "", reason: "", status: "" };
    const { matched, unmatched } = matchReport(
      [
        { ...base, row: 1, email: "A@x.com ", reason: "dup" },
        { ...base, row: 2, leadId: "l-2", status: "Rejected" },
        { ...base, row: 3, name: "CY FOX", company: "Z Inc.", status: "Accepted" },
        { ...base, row: 4, email: "nobody@x.com", status: "Rejected" },
        { ...base, row: 5, email: "a@x.com", reason: "dup" },
      ],
      leads,
    );
    expect(matched.map((m) => m.id)).toEqual(["1", "2"]);
    expect(unmatched.map((u) => u.row)).toEqual([4]);
  });
  it("finds the reason and status columns", () => {
    expect(findReportColumns(["Email", "Status", "Reject Reason"], [["a", "Rejected", "Dup"]])).toEqual({ reason: 2, status: 1 });
    expect(findReportColumns(["Email", "Client comments"], [["a", "Dup"]])).toEqual({ reason: 1, status: -1 });
    expect(findReportColumns(["Email"], [["a"]])).toEqual({ reason: -1, status: -1 });
  });
});

describe("backtest", () => {
  it("separates what the file could have shown from what it could not", () => {
    const leads = [lead({ job_title: "IT Manager" }), lead({}), lead({ job_title: "Security Lead" }), lead({ email: "x@gmail.com" }), lead({})];
    const refused = new Map([[leads[0]!.row, "Wrong title"], [leads[1]!.row, "Email bounced"], [leads[2]!.row, "Title"]]);
    const r = backtest({ leads, refused, context: { spec: specSchema.parse({ seniorities: ["director"] }), now } });
    expect([r.delivered, r.refused, r.caught.length, r.flagged.length, r.missed.length, r.falseAlarms.length]).toEqual([5, 3, 1, 1, 1, 1]);
    expect(r.reasons[0]).toMatchObject({ reason: "wrong_title", refused: 2, caught: 1 });
  });
});

describe("speed", () => {
  it("checks 20,000 leads against 20,000 accounts in a few seconds", () => {
    const accounts = buildList("T", Array.from({ length: 20_000 }, (_, i) => ({ company: `Company n${i} Ltd`, domain: `company${i}.com` })));
    const leads = Array.from({ length: 20_000 }, (_, i) => lead({ email: `p${i}@company${i % 25_000}.com`, company: `Company n${i}`, phone: "+44 20 7183 8750", country: "UK", employees: "51-200", job_title: i % 2 ? "Senior IT Manager" : "VP, Finance" }));
    const start = performance.now();
    const r = run(leads, { countries: ["GB"], seniorities: ["manager", "vp"], functions: ["it", "finance"], perCompany: 3, employeesMin: 50 }, { targetAccounts: accounts });
    const seconds = (performance.now() - start) / 1000;
    expect(r.summary.pass).toBe(20_000);
    expect(seconds).toBeLessThan(15);
    console.info(`20,000 leads checked in ${seconds.toFixed(1)} s`);
  });
});
