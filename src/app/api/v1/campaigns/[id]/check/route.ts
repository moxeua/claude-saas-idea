import { z } from "zod";
import { FIELDS } from "@/engine/types";
import { isoDay } from "@/lib/dates";
import { api, readJson } from "@/server/api";
import { env } from "@/server/env";
import { Problem } from "@/server/errors";
import { API_MAX_LEADS, checkFromApi } from "@/server/services/batches";

const known = new Set<string>(FIELDS);
const value = z.union([z.string(), z.number(), z.boolean()]).nullish().transform((v) => (v === null || v === undefined ? "" : String(v)));
const body = z.object({
  file: z.string().max(200).optional(),
  leads: z.array(z.record(z.string().max(200), z.union([value, z.record(z.string().max(40), value)]))).min(1, "Send at least one lead.").max(API_MAX_LEADS, `Send up to ${API_MAX_LEADS} leads at a time.`),
});

export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(request, async (actor) => {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Problem("Campaign not found.", "not_found");
    const d = body.parse(await readJson(request));
    const input = d.leads.map((l) => {
      const fields: Record<string, string> = {};
      const extra: Record<string, string> = {};
      let answers: Record<string, string> = {};
      for (const [key, v] of Object.entries(l)) {
        if (key === "answers" && typeof v === "object") answers = v;
        else if (typeof v === "object") throw new Problem(`"${key}" must be text or a number.`);
        else if (known.has(key)) fields[key] = v;
        else extra[key] = v;
      }
      return { fields, answers, extra };
    });
    const { batchId, leads } = await checkFromApi(actor, id, d.file ?? `API ${isoDay(new Date())}`, input);
    return {
      file: { id: batchId, url: `${env().APP_URL}/app/files/${batchId}` },
      leads: leads.map((l) => ({
        row: l.rowNo,
        result: l.verdict === "check" ? "look" : l.verdict,
        problems: l.data!.findings.map((f) => ({ rule: f.rule, severity: f.severity === "fail" ? "fail" : "look", field: f.field, message: f.message, ...(f.suggestion ? { suggestion: f.suggestion } : {}) })),
        changes: l.data!.fixes.map((f) => ({ field: f.field, from: f.from, to: f.to, why: f.why })),
        lead: { ...l.data!.lead.fields, ...(Object.keys(l.data!.lead.answers).length ? { answers: l.data!.lead.answers } : {}) },
      })),
    };
  });
