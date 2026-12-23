export interface LedgerInput {
  booked: number;
  delivered: number;
  accepted: number;
  waiting: number;
  open: number;
  agreed: number;
  disputed: number;
  /** Leads the seller has marked as replacements in later deliveries. */
  replaced: number;
  priceCents: number | null;
  costCents: number | null;
  basis: "accepted" | "delivered";
}

export interface Ledger extends LedgerInput {
  refused: number;
  /** Agreed refusals that have not been replaced yet. */
  owed: number;
  /** Leads still needed to fill the order, replacements included. */
  toDeliver: number;
  /** Null until the client has decided on at least one lead. */
  acceptance: number | null;
  billableCents: number | null;
  /** Money that depends on a decision that has not been made. */
  undecidedCents: number | null;
  replacementCostCents: number | null;
}

export function computeLedger(i: LedgerInput): Ledger {
  const refused = i.open + i.agreed + i.disputed;
  const owed = Math.max(0, i.agreed - i.replaced);
  // Disputed leads still count towards the order until the seller gives in. Open ones do not, so nobody is surprised.
  const standing = i.accepted + i.waiting + i.disputed;
  const decided = i.accepted + refused;
  const billable = i.basis === "accepted" ? i.accepted : Math.max(0, i.delivered - i.replaced);
  const undecided = i.basis === "accepted" ? i.waiting + i.open + i.disputed : 0;
  return {
    ...i,
    refused,
    owed,
    toDeliver: Math.max(0, i.booked - standing),
    acceptance: decided ? i.accepted / decided : null,
    billableCents: i.priceCents === null ? null : billable * i.priceCents,
    undecidedCents: i.priceCents === null ? null : undecided * i.priceCents,
    replacementCostCents: i.costCents === null ? null : owed * i.costCents,
  };
}

export const percent = (x: number) => `${(x * 100).toFixed(x > 0.995 && x < 1 ? 1 : 0)}%`;
