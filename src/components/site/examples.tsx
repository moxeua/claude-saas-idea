import { judgeRefusal, REFUSAL_REASONS, STANDING_LABELS } from "@/engine/refusals";
import { checkLeads } from "@/engine/check";
import { activeRules } from "@/engine/rules";
import { computeLedger } from "@/lib/ledger";
import { money } from "@/lib/plans";
import { SAMPLE_LEADS, SAMPLE_SPEC } from "@/lib/sample";
import { LedgerBar } from "../leads/ledger-bar";
import { Tag } from "../ui";

/** Small pictures of the product, made with the product's own code and labelled as samples. */
const NOW = new Date("2026-12-01T00:00:00Z");

export function ReviewExample() {
  const rows = [SAMPLE_LEADS[0]!, SAMPLE_LEADS[1]!, SAMPLE_LEADS[5]!];
  return (
    <figure className="sheet mt-auto">
      <div className="border-b border-line px-5 py-4">
        <p className="font-semibold">Cloud security report, delivery 3</p>
        <p className="text-sm text-muted">Review by 9 December 2026</p>
      </div>
      <ul className="divide-y divide-line text-sm">
        {rows.map((l, i) => (
          <li key={l.row} className={i === 1 ? "bg-pink-wash px-5 py-3" : "px-5 py-3"}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  {l.fields.first_name} {l.fields.last_name}
                </p>
                <p className="text-muted">
                  {l.fields.job_title}, {l.fields.company}
                </p>
              </div>
              {i === 1 ? <Tag tone="pink">Refused</Tag> : <span className="text-sm text-muted">Fits</span>}
            </div>
            {i === 1 && <p className="mt-1.5">Reason: {REFUSAL_REASONS.known.label}</p>}
          </li>
        ))}
      </ul>
      <figcaption className="border-t border-line px-5 py-3 text-xs text-muted">Sample. The people and companies are invented.</figcaption>
    </figure>
  );
}

export function RefusalExample() {
  const lead = checkLeads([SAMPLE_LEADS[3]!], { spec: SAMPLE_SPEC, now: NOW }).leads[0]!;
  const judged = judgeRefusal("wrong_place", lead, activeRules(SAMPLE_SPEC, { targetAccounts: false, exclusions: false }));
  return (
    <figure className="sheet mt-auto">
      <div className="px-5 py-4 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold">
              {lead.lead.fields.first_name} {lead.lead.fields.last_name}
            </p>
            <p className="text-muted">
              {lead.lead.fields.job_title}, {lead.lead.fields.company}, {lead.lead.fields.country}
            </p>
          </div>
          <Tag tone="canary">{STANDING_LABELS[judged.standing]}</Tag>
        </div>
        <dl className="mt-4 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-2">
          <dt className="text-muted">Client says</dt>
          <dd>{REFUSAL_REASONS.wrong_place.label}</dd>
          <dt className="text-muted">The file says</dt>
          <dd>{judged.explanation}</dd>
          <dt className="text-muted">The spec says</dt>
          <dd>Countries: United States, United Kingdom</dd>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2" aria-hidden="true">
          <span className="rounded border border-edge px-3 py-1.5 font-semibold">Agree and replace</span>
          <span className="rounded border border-edge px-3 py-1.5 font-semibold">Dispute</span>
        </div>
      </div>
      <figcaption className="border-t border-line px-5 py-3 text-xs text-muted">Sample. The people and companies are invented.</figcaption>
    </figure>
  );
}

export function LedgerExample() {
  const ledger = computeLedger({ booked: 200, delivered: 164, accepted: 121, waiting: 24, open: 5, agreed: 12, disputed: 2, replaced: 8, priceCents: 4500, costCents: 2000, basis: "accepted" });
  return (
    <figure className="sheet p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="font-semibold">Cloud security report</p>
        <p className="text-sm text-muted">200 leads at {money(4500)}</p>
      </div>
      <div className="mt-5">
        <LedgerBar ledger={ledger} />
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-5 border-t border-line pt-5 sm:grid-cols-3">
        {[
          ["To bill now", money(ledger.billableCents!)],
          ["Not decided yet", money(ledger.undecidedCents!)],
          ["Replacements owed", String(ledger.owed)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="font-head text-xl font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <figcaption className="mt-5 text-xs text-muted">Sample campaign with invented numbers.</figcaption>
    </figure>
  );
}
