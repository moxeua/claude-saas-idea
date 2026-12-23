import { countryName, stateName } from "@/engine/places";
import { FUNCTION_LABELS, INDUSTRY_LABELS, SENIORITY_LABELS, type Spec } from "@/engine/types";

export const names = (list: string[], label: (x: string) => string, max = 3) => (list.length <= max ? list.map(label).join(", ") : `${list.slice(0, max - 1).map(label).join(", ")} and ${list.length - max + 1} more`);

/** A spec in a few words, for lists and headings. */
export function specSummary(spec: Spec): string[] {
  const out: string[] = [];
  if (spec.seniorities.length) out.push(names(spec.seniorities, (x) => SENIORITY_LABELS[x as "vp"]));
  if (spec.functions.length) out.push(names(spec.functions, (x) => FUNCTION_LABELS[x as "it"]));
  if (spec.titleInclude.length) out.push(`${spec.titleInclude.length} listed ${spec.titleInclude.length === 1 ? "title" : "titles"}`);
  if (spec.countries.length) out.push(names(spec.countries, countryName));
  if (spec.states.length) out.push(names(spec.states, stateName));
  if (spec.employeesMin !== null || spec.employeesMax !== null) out.push(sizeText(spec));
  if (spec.industries.length) out.push(names(spec.industries, (x) => INDUSTRY_LABELS[x as "retail"], 2));
  if (spec.perCompany !== null) out.push(`${spec.perCompany} per company`);
  return out;
}
export const sizeText = ({ employeesMin: a, employeesMax: b }: Spec) => (a !== null && b !== null ? `${a.toLocaleString("en-US")} to ${b.toLocaleString("en-US")} employees` : a !== null ? `${a.toLocaleString("en-US")} or more employees` : `up to ${b!.toLocaleString("en-US")} employees`);
