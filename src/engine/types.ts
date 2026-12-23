import { z } from "zod";

/** Fields Passmuster understands. Everything else in a file is kept as an extra column. */
export const FIELDS = [
  "lead_id",
  "email",
  "first_name",
  "last_name",
  "full_name",
  "job_title",
  "company",
  "domain",
  "phone",
  "country",
  "state",
  "city",
  "postal_code",
  "employees",
  "industry",
  "lead_date",
  "consent_date",
  "asset",
] as const;
export type FieldKey = (typeof FIELDS)[number];

export const FIELD_LABELS: Record<FieldKey, string> = {
  lead_id: "Lead ID",
  email: "Email",
  first_name: "First name",
  last_name: "Last name",
  full_name: "Full name",
  job_title: "Job title",
  company: "Company",
  domain: "Website",
  phone: "Phone",
  country: "Country",
  state: "State",
  city: "City",
  postal_code: "Postcode",
  employees: "Employees",
  industry: "Industry",
  lead_date: "Lead date",
  consent_date: "Consent date",
  asset: "Asset",
};

export const SENIORITIES = ["owner", "c_level", "vp", "head", "director", "manager", "senior", "staff", "entry"] as const;
export type Seniority = (typeof SENIORITIES)[number];
export const SENIORITY_LABELS: Record<Seniority, string> = {
  owner: "Owner or partner",
  c_level: "C-level",
  vp: "Vice president",
  head: "Head of",
  director: "Director",
  manager: "Manager",
  senior: "Senior specialist",
  staff: "Specialist",
  entry: "Intern or assistant",
};

export const JOB_FUNCTIONS = [
  "it",
  "security",
  "engineering",
  "data",
  "product",
  "marketing",
  "sales",
  "finance",
  "hr",
  "operations",
  "supply_chain",
  "legal",
  "support",
  "healthcare",
  "education",
  "research",
  "design",
  "facilities",
  "general",
  "admin",
] as const;
export type JobFunction = (typeof JOB_FUNCTIONS)[number];
export const FUNCTION_LABELS: Record<JobFunction, string> = {
  it: "IT",
  security: "Security",
  engineering: "Engineering",
  data: "Data and analytics",
  product: "Product",
  marketing: "Marketing",
  sales: "Sales",
  finance: "Finance",
  hr: "HR",
  operations: "Operations",
  supply_chain: "Supply chain and purchasing",
  legal: "Legal and compliance",
  support: "Customer support",
  healthcare: "Healthcare",
  education: "Education",
  research: "Research",
  design: "Design",
  facilities: "Facilities",
  general: "General management",
  admin: "Administration",
};

export const INDUSTRIES = [
  "software",
  "it_services",
  "telecom",
  "financial_services",
  "insurance",
  "healthcare",
  "life_sciences",
  "manufacturing",
  "automotive",
  "aerospace_defense",
  "energy_utilities",
  "construction",
  "real_estate",
  "retail",
  "consumer_goods",
  "food_beverage",
  "transport_logistics",
  "travel_hospitality",
  "media_entertainment",
  "marketing_advertising",
  "professional_services",
  "legal_services",
  "education",
  "government",
  "nonprofit",
  "agriculture",
] as const;
export type Industry = (typeof INDUSTRIES)[number];
export const INDUSTRY_LABELS: Record<Industry, string> = {
  software: "Software and internet",
  it_services: "IT services",
  telecom: "Telecoms",
  financial_services: "Financial services",
  insurance: "Insurance",
  healthcare: "Healthcare",
  life_sciences: "Pharma and life sciences",
  manufacturing: "Manufacturing",
  automotive: "Automotive",
  aerospace_defense: "Aerospace and defence",
  energy_utilities: "Energy and utilities",
  construction: "Construction",
  real_estate: "Property",
  retail: "Retail",
  consumer_goods: "Consumer goods",
  food_beverage: "Food and drink",
  transport_logistics: "Transport and logistics",
  travel_hospitality: "Travel and hospitality",
  media_entertainment: "Media and entertainment",
  marketing_advertising: "Marketing and advertising",
  professional_services: "Professional services",
  legal_services: "Legal services",
  education: "Education",
  government: "Government",
  nonprofit: "Non-profit",
  agriculture: "Agriculture",
};

const shortText = z.string().trim().min(1).max(120);

export const questionSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(200),
  required: z.boolean().default(true),
  accepted: z.array(shortText).max(50).default([]),
});
export type Question = z.infer<typeof questionSchema>;

export const specSchema = z.object({
  required: z.array(z.enum(FIELDS)).max(FIELDS.length).default(["email", "first_name", "last_name", "job_title", "company"]),
  businessEmail: z.boolean().default(true),
  sharedInbox: z.enum(["allow", "check", "fail"]).default("check"),
  countries: z.array(z.string().length(2)).max(250).default([]),
  excludeCountries: z.array(z.string().length(2)).max(250).default([]),
  states: z.array(z.string().max(6)).max(120).default([]),
  titleInclude: z.array(shortText).max(200).default([]),
  titleExclude: z.array(shortText).max(200).default([]),
  seniorities: z.array(z.enum(SENIORITIES)).max(SENIORITIES.length).default([]),
  functions: z.array(z.enum(JOB_FUNCTIONS)).max(JOB_FUNCTIONS.length).default([]),
  employeesMin: z.number().int().min(1).max(10_000_000).nullable().default(null),
  employeesMax: z.number().int().min(1).max(10_000_000).nullable().default(null),
  industries: z.array(z.enum(INDUSTRIES)).max(INDUSTRIES.length).default([]),
  excludeIndustries: z.array(z.enum(INDUSTRIES)).max(INDUSTRIES.length).default([]),
  perCompany: z.number().int().min(1).max(10_000).nullable().default(null),
  duplicateDays: z.number().int().min(0).max(3650).nullable().default(90),
  duplicateScope: z.enum(["campaign", "client"]).default("client"),
  checkPhone: z.boolean().default(true),
  phoneMatchesCountry: z.boolean().default(false),
  maxAgeDays: z.number().int().min(1).max(3650).nullable().default(null),
  questions: z.array(questionSchema).max(20).default([]),
});
export type Spec = z.infer<typeof specSchema>;
export const emptySpec = (): Spec => specSchema.parse({});

export const RULES = [
  "missing_field",
  "email_format",
  "email_typo",
  "email_free",
  "email_disposable",
  "email_shared",
  "duplicate_in_file",
  "duplicate_delivered",
  "do_not_contact",
  "not_target_account",
  "account_near_match",
  "country",
  "state",
  "title_excluded",
  "title",
  "seniority",
  "job_function",
  "employees",
  "industry",
  "company_limit",
  "phone",
  "phone_country",
  "lead_age",
  "consent",
  "answer",
  "test_entry",
] as const;
export type RuleCode = (typeof RULES)[number];

export const RULE_LABELS: Record<RuleCode, string> = {
  missing_field: "Required field is empty",
  email_format: "Email is not valid",
  email_typo: "Email looks mistyped",
  email_free: "Personal email address",
  email_disposable: "Throwaway email address",
  email_shared: "Shared inbox",
  duplicate_in_file: "Same person twice in the file",
  duplicate_delivered: "Already delivered",
  do_not_contact: "On a do-not-send list",
  not_target_account: "Not a target account",
  account_near_match: "Company nearly matches a target account",
  country: "Outside the target countries",
  state: "Outside the target states",
  title_excluded: "Excluded job title",
  title: "Job title not on the list",
  seniority: "Wrong seniority",
  job_function: "Wrong job function",
  employees: "Wrong company size",
  industry: "Wrong industry",
  company_limit: "Too many leads from one company",
  phone: "Phone number is not valid",
  phone_country: "Phone and country do not match",
  lead_age: "Lead is too old",
  consent: "No consent date",
  answer: "Qualification answer not accepted",
  test_entry: "Looks like a test entry",
};

export type Severity = "fail" | "check";
export type Verdict = "pass" | "check" | "fail";

export interface Finding {
  rule: RuleCode;
  severity: Severity;
  field?: FieldKey | string;
  /** Plain sentence with the value that caused it. */
  message: string;
  suggestion?: string;
}

export interface Fix {
  field: FieldKey | string;
  from: string;
  to: string;
  why: string;
}

export interface Lead {
  /** Position in the source file, starting at 1 for the first data row. */
  row: number;
  fields: Partial<Record<FieldKey, string>>;
  answers: Record<string, string>;
  /** Columns that were not mapped to a field, by header. */
  extra: Record<string, string>;
}

/** Rules a person has decided to allow for one lead. */
export interface Allowance {
  rules: RuleCode[];
  note: string;
}

export interface CheckedLead {
  row: number;
  lead: Lead;
  verdict: Verdict;
  findings: Finding[];
  allowed: Finding[];
  fixes: Fix[];
  keys: LeadKeys;
  title: { seniority: Seniority | null; functions: JobFunction[] } | null;
}

export interface LeadKeys {
  email: string | null;
  domain: string | null;
  company: string | null;
  person: string | null;
}

/** An entry in an account or exclusion list after normalising. */
export interface MatchList {
  name: string;
  emails: Set<string>;
  domains: Set<string>;
  companies: Set<string>;
  /** Display names by company key, used for near-match suggestions. */
  labels: Map<string, string>;
}

export interface PastLead {
  keys: LeadKeys;
  deliveredAt: Date;
  /** Refused leads do not use up the per-company limit. */
  counts: boolean;
}

export interface CheckContext {
  spec: Spec;
  targetAccounts?: MatchList | null;
  exclusions?: MatchList[];
  history?: PastLead[];
  now?: Date;
  disposableDomains?: Set<string>;
  /** Turns a normalised key into what is stored in history. Identity in the browser, keyed hash on the server. */
  fingerprint?: (key: string) => string;
  allowances?: Map<number, Allowance>;
  dateOrder?: "mdy" | "dmy";
}

export interface CheckSummary {
  total: number;
  pass: number;
  check: number;
  fail: number;
  byRule: { rule: RuleCode; severity: Severity; count: number }[];
  fixes: number;
}

export interface CheckResult {
  leads: CheckedLead[];
  summary: CheckSummary;
  dateOrder: "mdy" | "dmy" | null;
}
