import { FIELD_LABELS, FIELDS, type FieldKey, type Lead, type Question } from "@/engine/types";
import { z } from "zod";

/** One column in the file a client receives. */
export const layoutColumnSchema = z.object({
  source: z.string().min(1).max(120),
  header: z.string().trim().min(1).max(120),
});
export type LayoutColumn = z.infer<typeof layoutColumnSchema>;
export const layoutSchema = z.array(layoutColumnSchema).max(80);

const DEFAULT_ORDER: FieldKey[] = ["lead_id", "first_name", "last_name", "email", "phone", "job_title", "company", "domain", "employees", "industry", "city", "state", "postal_code", "country", "asset", "lead_date", "consent_date"];

/** Fields the leads really have, in a usual order, then answers and extra columns. */
export function defaultLayout(leads: Lead[], questions: Question[]): LayoutColumn[] {
  const present = new Set<string>();
  const extras = new Set<string>();
  for (const l of leads) {
    for (const f of FIELDS) if (l.fields[f]) present.add(f);
    for (const k of Object.keys(l.extra)) extras.add(k);
  }
  return [
    ...DEFAULT_ORDER.filter((f) => present.has(f)).map((f) => ({ source: f as string, header: FIELD_LABELS[f] })),
    ...questions.map((q) => ({ source: `question:${q.id}`, header: q.label })),
    ...[...extras].slice(0, 40).map((k) => ({ source: `extra:${k}`, header: k })),
  ];
}

export function layoutValue(lead: Lead, source: string): string {
  if (source.startsWith("question:")) return lead.answers[source.slice(9)] ?? "";
  if (source.startsWith("extra:")) return lead.extra[source.slice(6)] ?? "";
  if (source === "full_name") return lead.fields.full_name ?? [lead.fields.first_name, lead.fields.last_name].filter(Boolean).join(" ");
  return lead.fields[source as FieldKey] ?? "";
}

export function layoutTable(leads: Lead[], layout: LayoutColumn[]): { headers: string[]; rows: string[][] } {
  return { headers: layout.map((c) => c.header), rows: leads.map((l) => layout.map((c) => layoutValue(l, c.source))) };
}
