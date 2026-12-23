import { checkLeads } from "./check";
import { REFUSAL_REASONS, readReason, type RefusalReason } from "./refusals";
import type { CheckContext, CheckedLead, Lead } from "./types";

export interface BacktestInput {
  leads: Lead[];
  /** Row numbers the client refused, with the reason text from the report. */
  refused: Map<number, string>;
  context: CheckContext;
}

export interface BacktestResult {
  delivered: number;
  refused: number;
  /** Refused leads that break the spec in the file as delivered. */
  caught: { lead: CheckedLead; reasonText: string }[];
  /** Refused leads where the check would have asked a person to look. */
  flagged: { lead: CheckedLead; reasonText: string }[];
  /** Refused leads the file gives no hint about. */
  missed: { lead: CheckedLead; reasonText: string }[];
  /** Leads the check fails although the client took them. The spec entered may be stricter than the real one. */
  falseAlarms: CheckedLead[];
  reasons: { reason: RefusalReason; label: string; refused: number; caught: number }[];
}

export function backtest({ leads, refused, context }: BacktestInput): BacktestResult {
  const { leads: checked } = checkLeads(leads, context);
  const result: BacktestResult = { delivered: checked.length, refused: 0, caught: [], flagged: [], missed: [], falseAlarms: [], reasons: [] };
  const byReason = new Map<RefusalReason, { refused: number; caught: number }>();
  for (const lead of checked) {
    const reasonText = refused.get(lead.row);
    if (reasonText === undefined) {
      if (lead.verdict === "fail") result.falseAlarms.push(lead);
      continue;
    }
    result.refused++;
    const reason = readReason(reasonText);
    const tally = byReason.get(reason) ?? { refused: 0, caught: 0 };
    tally.refused++;
    if (lead.verdict === "fail") {
      tally.caught++;
      result.caught.push({ lead, reasonText });
    } else if (lead.verdict === "check") result.flagged.push({ lead, reasonText });
    else result.missed.push({ lead, reasonText });
    byReason.set(reason, tally);
  }
  result.reasons = [...byReason].map(([reason, t]) => ({ reason, label: REFUSAL_REASONS[reason].label, ...t })).sort((a, b) => b.refused - a.refused);
  return result;
}
