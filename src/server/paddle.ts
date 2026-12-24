import "server-only";
import type { Interval, PaidPlan } from "@/lib/plans";
import { env } from "./env";

/** The price of each plan at Paddle, as set in the environment. */
export function prices(): { plan: PaidPlan; interval: Interval; id: string | undefined }[] {
  const e = env();
  return [
    { plan: "town", interval: "month", id: e.PADDLE_PRICE_TOWN_MONTH },
    { plan: "town", interval: "year", id: e.PADDLE_PRICE_TOWN_YEAR },
    { plan: "city", interval: "month", id: e.PADDLE_PRICE_CITY_MONTH },
    { plan: "city", interval: "year", id: e.PADDLE_PRICE_CITY_YEAR },
    { plan: "county", interval: "month", id: e.PADDLE_PRICE_COUNTY_MONTH },
    { plan: "county", interval: "year", id: e.PADDLE_PRICE_COUNTY_YEAR },
  ];
}

/** True once every setting that a purchase needs is there. Until then the app says so and sells nothing. */
export function billingConnected(): boolean {
  const e = env();
  return Boolean(e.PADDLE_API_KEY && e.PADDLE_CLIENT_TOKEN && e.PADDLE_WEBHOOK_SECRET && prices().every((p) => p.id));
}
