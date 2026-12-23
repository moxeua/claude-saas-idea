import { companyKey } from "./company";
import { cleanEmail } from "./email";
import { isBlank, list, plain, tidy } from "./text";
import { RULE_LABELS, type CheckedLead, type RuleCode } from "./types";

/** Reasons a client can give. Some can be tested against the spec, others cannot. */
export const REFUSAL_REASONS = {
  wrong_title: { label: "Wrong job title, level or function", rules: ["title", "title_excluded", "seniority", "job_function"] },
  wrong_company: { label: "Not on the target account list", rules: ["not_target_account", "account_near_match"] },
  wrong_size: { label: "Wrong company size", rules: ["employees"] },
  wrong_industry: { label: "Wrong industry", rules: ["industry"] },
  wrong_place: { label: "Wrong country or state", rules: ["country", "state", "phone_country"] },
  duplicate: { label: "Duplicate", rules: ["duplicate_in_file", "duplicate_delivered"] },
  over_limit: { label: "Too many from one company", rules: ["company_limit"] },
  excluded: { label: "On our exclusion list", rules: ["do_not_contact"] },
  bad_email: { label: "Email is personal, invalid or bounced", rules: ["email_format", "email_free", "email_disposable", "email_shared", "email_typo"] },
  bad_phone: { label: "Phone is wrong or not in service", rules: ["phone", "phone_country"] },
  incomplete: { label: "Missing information", rules: ["missing_field", "consent"] },
  wrong_answer: { label: "Qualification answer not accepted", rules: ["answer"] },
  too_old: { label: "Lead is too old", rules: ["lead_age"] },
  fake: { label: "Test or fake entry", rules: ["test_entry"] },
  known: { label: "Already in our CRM", rules: ["do_not_contact", "duplicate_delivered"] },
  left_company: { label: "Person has left the company", rules: [] },
  not_interested: { label: "Not interested or not ready", rules: [] },
  other: { label: "Another reason", rules: [] },
} as const satisfies Record<string, { label: string; rules: readonly RuleCode[] }>;
export type RefusalReason = keyof typeof REFUSAL_REASONS;
export const REFUSAL_REASON_KEYS = Object.keys(REFUSAL_REASONS) as RefusalReason[];

const REASON_WORDS: [RefusalReason, RegExp][] = [
  ["left_company", /\b(?:left|no longer|former|not with|moved on|retired|nlwc)\b/],
  ["known", /\b(?:already in (?:our )?(?:crm|database|system|salesforce|hubspot|marketo)|existing (?:customer|client|contact|lead|record|opportunity)|current customer|in crm|known contact|open opportunity)\b/],
  ["over_limit", /\b(?:cap|per company|per account|too many|max(?:imum)? leads|lpc|cpc limit|exceed\w*|over limit|leads per)\b/],
  ["duplicate", /\b(?:dup\w*|already (?:received|delivered|submitted)|repeat)\b/],
  ["excluded", /\b(?:suppress\w*|exclu\w*|do not (?:contact|call|email)|dnc|opt(?:ed)? ?out|unsubscribed?|competitor|blocklist|blacklist)\b/],
  ["not_interested", /\b(?:not interested|no interest|not ready|no budget|did not respond|no response|unresponsive|no answer|not qualified by sales|never downloaded|do(?:es)? not recall|no recollection|timing)\b/],
  ["wrong_size", /\b(?:size|employees?|headcount|too small|too large|revenue|emp)\b/],
  ["wrong_industry", /\b(?:industry|sector|vertical)\b/],
  ["wrong_title", /\b(?:title|seniority|level|role|persona|function|designation|department|junior|decision maker)\b/],
  ["wrong_place", /\b(?:country|geo|geography|region|state|location|territory|outside (?:the )?(?:us|uk|eu))\b/],
  ["bad_phone", /\b(?:phone|disconnected|number|telephone|dial)\b/],
  ["bad_email", /\b(?:e ?mail|bounced?|undeliverable|gmail|domain|mailbox|hard bounce)\b/],
  ["wrong_company", /\b(?:tal|abm|target (?:account|list)|named account|account list|not (?:on|in) (?:the )?list|non target|company (?:mismatch|not)|wrong company|icp)\b/],
  ["too_old", /\b(?:old|expired|age|stale|date)\b/],
  ["wrong_answer", /\b(?:question|answer|custom question|cq|qualification|bant)\b/],
  ["incomplete", /\b(?:missing|blank|incomplete|empty|consent|opt ?in)\b/],
  ["fake", /\b(?:fake|test|bogus|spam|bot|fictitious|junk)\b/],
];

export function readReason(text: string): RefusalReason {
  const t = plain(text);
  if (!t) return "other";
  for (const [reason, pattern] of REASON_WORDS) if (pattern.test(t)) return reason;
  return "other";
}

export type Standing = "supported" | "not_supported" | "cannot_tell" | "outside_spec";
export const STANDING_LABELS: Record<Standing, string> = {
  supported: "The spec backs the client",
  not_supported: "The lead meets the spec",
  cannot_tell: "The file cannot settle it",
  outside_spec: "Not part of the spec",
};

export interface Judgement {
  standing: Standing;
  explanation: string;
}

/** Compares a refusal with what the spec says about the lead. */
export function judgeRefusal(reason: RefusalReason, lead: Pick<CheckedLead, "findings" | "allowed">, activeRules: ReadonlySet<RuleCode>): Judgement {
  const all = [...lead.findings, ...lead.allowed];
  const rules = REFUSAL_REASONS[reason].rules as readonly RuleCode[];
  const relevant = all.filter((f) => rules.includes(f.rule));
  const broken = relevant.find((f) => f.severity === "fail");
  if (broken) return { standing: "supported", explanation: broken.message };
  const unsure = relevant[0];
  if (unsure) return { standing: "cannot_tell", explanation: unsure.message };
  if (reason === "not_interested") return { standing: "outside_spec", explanation: "Interest is not part of the spec. Many contracts do not accept it as a reason. Check yours." };
  if (reason === "left_company") return { standing: "cannot_tell", explanation: "The file does not show whether the person still works there. Ask the client for proof or check it yourself." };
  if (reason === "known") return { standing: "not_supported", explanation: "The lead was not on any list the client gave you for this campaign." };
  if (reason === "bad_email") return { standing: "cannot_tell", explanation: "The address is a well-formed business email. Only a bounce message can show that it does not work." };
  if (reason === "bad_phone") return { standing: "cannot_tell", explanation: "The number has a valid format. Only a call can show whether it is in service." };
  const other = all.find((f) => f.severity === "fail");
  if (reason === "other" || !rules.length) {
    if (other) return { standing: "supported", explanation: other.message };
    return { standing: "cannot_tell", explanation: "The reason does not match a rule in the spec. Ask the client which rule the lead broke." };
  }
  if (!rules.some((r) => activeRules.has(r))) return { standing: "outside_spec", explanation: `The spec has no rule about this (${REFUSAL_REASONS[reason].label.toLowerCase()}).` };
  if (other) return { standing: "supported", explanation: `The stated reason does not hold, but the lead breaks another rule: ${other.message}` };
  return { standing: "not_supported", explanation: `The lead meets this part of the spec (${list([...new Set(rules.filter((r) => activeRules.has(r)).map((r) => RULE_LABELS[r].toLowerCase()))])}: no problem found).` };
}

export interface ReportRow {
  row: number;
  leadId: string;
  email: string;
  name: string;
  company: string;
  reason: string;
  status: string;
}

export interface DeliveredLead {
  id: string;
  leadId: string;
  email: string;
  name: string;
  company: string;
}

const ACCEPTED = /^(?:accept\w*|approved?|valid|ok|yes|pass\w*|good|qualified|billable|true)$/;
/** Rejection reports sometimes list every lead with a status. Accepted rows are skipped. */
export function isRefusedRow(row: ReportRow): boolean {
  const status = plain(row.status);
  if (status && ACCEPTED.test(status)) return false;
  return Boolean(status || row.reason || row.email || row.leadId || row.name);
}

export function matchReport(report: ReportRow[], leads: DeliveredLead[]): { matched: { row: ReportRow; id: string }[]; unmatched: ReportRow[] } {
  const byId = new Map<string, string>();
  const byEmail = new Map<string, string>();
  const byPerson = new Map<string, string>();
  for (const l of leads) {
    if (l.leadId) byId.set(plain(l.leadId), l.id);
    if (l.email) byEmail.set(cleanEmail(l.email), l.id);
    if (l.name) byPerson.set(`${plain(l.name)}|${companyKey(l.company)}`, l.id);
  }
  const matched: { row: ReportRow; id: string }[] = [];
  const unmatched: ReportRow[] = [];
  const used = new Set<string>();
  for (const row of report) {
    if (!isRefusedRow(row)) continue;
    const id =
      (row.email && !isBlank(row.email) && byEmail.get(cleanEmail(row.email))) ||
      (row.leadId && !isBlank(row.leadId) && byId.get(plain(row.leadId))) ||
      (row.name && byPerson.get(`${plain(row.name)}|${companyKey(row.company)}`)) ||
      null;
    if (id && !used.has(id)) {
      used.add(id);
      matched.push({ row, id });
    } else if (!id) unmatched.push(row);
  }
  return { matched, unmatched };
}

const REPORT_HEADERS = {
  reason: ["reason", "rejection reason", "reject reason", "rejected reason", "reason for rejection", "refusal reason", "comments", "comment", "notes", "note", "remarks", "feedback", "return reason", "error", "error message", "disposition reason", "invalid reason", "reasons", "details"],
  status: ["status", "lead status", "disposition", "result", "accepted", "qualified", "outcome", "validity", "decision", "accepted rejected", "review status"],
};
/** Finds the reason and status columns in a rejection report. */
export function findReportColumns(headers: string[], rows: string[][]): { reason: number; status: number } {
  const keys = headers.map((h) => plain(h));
  const find = (names: string[]) => {
    for (const n of names) {
      const i = keys.indexOf(n);
      if (i >= 0 && rows.some((r) => tidy(r[i]))) return i;
    }
    return keys.findIndex((k, i) => names.some((n) => n.length > 5 && k.includes(n)) && rows.some((r) => tidy(r[i])));
  };
  const reason = find(REPORT_HEADERS.reason);
  const status = find(REPORT_HEADERS.status);
  return { reason, status: status === reason ? -1 : status };
}
