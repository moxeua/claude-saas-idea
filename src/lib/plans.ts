export const PLAN_IDS = ["free", "solo", "team", "network"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type Interval = "month" | "year";

export interface Plan {
  id: PlanId;
  name: string;
  /** US dollars. */
  monthly: number;
  yearly: number;
  leads: number;
  campaigns: number | null;
  people: number;
  api: boolean;
  unbranded: boolean;
  for: string;
}

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", monthly: 0, yearly: 0, leads: 250, campaigns: 2, people: 1, api: false, unbranded: false, for: "One or two small campaigns" },
  solo: { id: "solo", name: "Solo", monthly: 59, yearly: 590, leads: 2_500, campaigns: 15, people: 3, api: false, unbranded: false, for: "One person delivering every week" },
  team: { id: "team", name: "Team", monthly: 149, yearly: 1_490, leads: 10_000, campaigns: null, people: 10, api: true, unbranded: true, for: "A delivery team with several clients" },
  network: { id: "network", name: "Network", monthly: 349, yearly: 3_490, leads: 50_000, campaigns: null, people: 40, api: true, unbranded: true, for: "Publishers and lead networks" },
};
export const PLAN_LIST = PLAN_IDS.map((id) => PLANS[id]);
export const TRIAL_DAYS = 14;
export const REFERRAL_LEADS = 500;
export const REFERRAL_MONTHS = 12;

export interface PlanState {
  plan: PlanId;
  billingStatus: "none" | "active" | "past_due" | "paused" | "canceled";
  periodEndsAt: Date | null;
  trialEndsAt: Date | null;
  grantedPlan: PlanId | null;
  grantedUntil: Date | null;
  bonusLeads: number;
  bonusUntil: Date | null;
}

export interface Entitlement {
  plan: Plan;
  reason: "paid" | "trial" | "granted" | "free";
  leads: number;
  trialDaysLeft: number | null;
}

const rank = (id: PlanId) => PLAN_IDS.indexOf(id);

/** The plan a workspace can use right now, whichever way it got it. */
export function entitlement(state: PlanState, now = new Date()): Entitlement {
  let best: PlanId = "free";
  let reason: Entitlement["reason"] = "free";
  // A failed payment keeps the plan until the paid period ends. Paddle retries in between.
  const paid = state.plan !== "free" && (state.billingStatus === "active" || ((state.billingStatus === "past_due" || state.billingStatus === "canceled") && state.periodEndsAt !== null && state.periodEndsAt > now));
  if (paid) {
    best = state.plan;
    reason = "paid";
  }
  if (state.grantedPlan && (!state.grantedUntil || state.grantedUntil > now) && rank(state.grantedPlan) > rank(best)) {
    best = state.grantedPlan;
    reason = "granted";
  }
  const trial = state.trialEndsAt !== null && state.trialEndsAt > now;
  if (trial && reason === "free") {
    best = "team";
    reason = "trial";
  }
  const bonus = state.bonusUntil && state.bonusUntil > now ? state.bonusLeads : 0;
  return {
    plan: PLANS[best],
    reason,
    leads: PLANS[best].leads + bonus,
    trialDaysLeft: reason === "trial" ? Math.max(1, Math.ceil((state.trialEndsAt!.getTime() - now.getTime()) / 86_400_000)) : null,
  };
}

export const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "ILS", "CHF", "SEK", "NZD", "SGD", "ZAR"] as const;
