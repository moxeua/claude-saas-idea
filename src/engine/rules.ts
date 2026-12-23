import type { RuleCode, Spec } from "./types";

/** Which rules a spec turns on. Used to explain refusals that the spec says nothing about. */
export function activeRules(spec: Spec, has: { targetAccounts: boolean; exclusions: boolean }): Set<RuleCode> {
  const rules = new Set<RuleCode>(["email_format", "email_typo", "email_disposable", "duplicate_in_file", "test_entry"]);
  const on = (condition: boolean, ...codes: RuleCode[]) => condition && codes.forEach((c) => rules.add(c));
  on(spec.required.length > 0, "missing_field");
  on(spec.businessEmail, "email_free");
  on(spec.sharedInbox !== "allow", "email_shared");
  on(spec.duplicateDays !== null, "duplicate_delivered");
  on(has.exclusions, "do_not_contact");
  on(has.targetAccounts, "not_target_account", "account_near_match");
  on(spec.countries.length > 0 || spec.excludeCountries.length > 0, "country");
  on(spec.states.length > 0, "state");
  on(spec.titleExclude.length > 0, "title_excluded");
  on(spec.titleInclude.length > 0, "title");
  on(spec.seniorities.length > 0, "seniority");
  on(spec.functions.length > 0, "job_function");
  on(spec.employeesMin !== null || spec.employeesMax !== null, "employees");
  on(spec.industries.length > 0 || spec.excludeIndustries.length > 0, "industry");
  on(spec.perCompany !== null, "company_limit");
  on(spec.checkPhone, "phone");
  on(spec.phoneMatchesCountry, "phone_country");
  on(spec.maxAgeDays !== null, "lead_age");
  on(spec.required.includes("consent_date"), "consent");
  on(spec.questions.length > 0, "answer");
  return rules;
}
