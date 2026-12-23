export const PLAN_IDS = ["free", "town", "city", "county"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type PaidPlan = Exclude<PlanId, "free">;
export const PAID_PLANS = ["town", "city", "county"] as const satisfies readonly PaidPlan[];
export type Interval = "month" | "year";

export interface Plan {
  id: PlanId;
  name: string;
  /** US dollars. */
  monthly: number;
  yearly: number;
  publications: number;
  /** Ballots and polls open at the same time. */
  live: number;
  /** Confirmed voters in a calendar year. Those set aside are not counted. */
  voters: number;
  /** New voters are turned away here. Null: never. */
  stop: number | null;
  people: number;
  selling: boolean;
  for: string;
}

/** The reasons for each number are in factory/02-product.md, section 4. */
export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", monthly: 0, yearly: 0, publications: 1, live: 1, voters: 250, stop: 1_000, people: 1, selling: false, for: "A first try, or a village" },
  town: { id: "town", name: "Town", monthly: 59, yearly: 468, publications: 1, live: 2, voters: 10_000, stop: null, people: 3, selling: true, for: "One paper or magazine" },
  city: { id: "city", name: "City", monthly: 149, yearly: 1_188, publications: 3, live: 6, voters: 60_000, stop: null, people: 10, selling: true, for: "A few titles, or a big yearly vote" },
  county: { id: "county", name: "County", monthly: 349, yearly: 2_988, publications: 10, live: 30, voters: 200_000, stop: null, people: 30, selling: true, for: "A group of local titles" },
};
export const PLAN_LIST = PLAN_IDS.map((id) => PLANS[id]);
export const REFUND_DAYS = 30;

export interface PlanState {
  plan: PlanId;
  billingStatus: "none" | "active" | "past_due" | "paused" | "canceled";
  periodEndsAt: Date | null;
  grantedPlan: PlanId | null;
  grantedUntil: Date | null;
}
export interface Entitlement {
  plan: Plan;
  reason: "paid" | "granted" | "free";
}
const rank = (id: PlanId) => PLAN_IDS.indexOf(id);

/** The plan a workspace can use right now, whichever way it got it. */
export function entitlement(state: PlanState, now = new Date()): Entitlement {
  let best: PlanId = "free";
  let reason: Entitlement["reason"] = "free";
  // A failed payment keeps the plan until the paid period ends. Paddle retries in between.
  const paid = state.plan !== "free" && (state.billingStatus === "active" || ((state.billingStatus === "past_due" || state.billingStatus === "canceled") && state.periodEndsAt !== null && state.periodEndsAt > now));
  if (paid) [best, reason] = [state.plan, "paid"];
  if (state.grantedPlan && (!state.grantedUntil || state.grantedUntil > now) && rank(state.grantedPlan) > rank(best)) [best, reason] = [state.grantedPlan, "granted"];
  return { plan: PLANS[best], reason };
}
/** The smallest plan that covers this many voters, or null when none does. */
export const planFor = (voters: number): Plan | null => PLAN_LIST.find((p) => p.voters >= voters) ?? null;
export const nextPlan = (id: PlanId): Plan | null => PLAN_LIST[rank(id) + 1] ?? null;

export const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
export function money(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
}
