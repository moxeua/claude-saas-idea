import "server-only";
import { z } from "zod";

const optional = z.string().trim().optional().transform((v) => v || undefined);
/** A line without a value in a settings file means "not set", not zero. */
const whole = (max: number, otherwise: number) => z.preprocess((v) => (typeof v === "string" && !v.trim() ? undefined : v), z.coerce.number().int().min(0).max(max).default(otherwise));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: optional,
  LOCAL_DATABASE_DIR: z.string().default(".data/pg"),
  DATA_KEY: optional,
  CRON_SECRET: optional,
  /** Set to 1 where the server runs all the time, so it does the regular jobs itself. */
  RUN_JOBS: optional.transform((v) => v === "1"),
  ADMIN_EMAILS: z.string().default(""),
  RESEND_API_KEY: optional,
  /** Writes every email to this folder as a file, for development and tests. */
  LOCAL_MAIL_DIR: optional,
  /** The most voting codes that leave in one day, for all publishers together. A ceiling for the mail bill. */
  MAILS_PER_DAY: whole(10_000_000, 30_000),
  EMAIL_FROM: z.string().default("Fairest <hello@localhost>"),
  SUPPORT_EMAIL: optional,
  LEGAL_NAME: optional,
  LEGAL_ADDRESS: optional,
  /** Shown in the privacy notice, for example "Vercel Inc. (USA), servers in Frankfurt". */
  LEGAL_HOSTING: optional,
  PADDLE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  PADDLE_API_KEY: optional,
  PADDLE_CLIENT_TOKEN: optional,
  PADDLE_WEBHOOK_SECRET: optional,
  PADDLE_PRICE_TOWN_MONTH: optional,
  PADDLE_PRICE_TOWN_YEAR: optional,
  PADDLE_PRICE_CITY_MONTH: optional,
  PADDLE_PRICE_CITY_YEAR: optional,
  PADDLE_PRICE_COUNTY_MONTH: optional,
  PADDLE_PRICE_COUNTY_YEAR: optional,
  POSTHOG_KEY: optional,
  POSTHOG_HOST: z.string().url().default("https://eu.i.posthog.com"),
  ERROR_WEBHOOK_URL: optional,
  /** Set to 1 where the host writes the x-vercel-ip-* headers itself. Always on at Vercel. */
  TRUST_PLACE_HEADERS: optional.transform((v) => v === "1"),
  /** Proxies in front of the app that write x-forwarded-for. Vercel counts as one. Anywhere else the default is none, because a visitor can write that header too. */
  TRUSTED_PROXIES: whole(5, process.env.VERCEL ? 1 : 0),
});
export type Env = z.infer<typeof schema>;

let cached: Env | undefined;
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) throw new Error(`Environment settings are not valid: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  const e = parsed.data;
  // The build runs without secrets, so it can happen anywhere. Only the running app needs them.
  if (process.env.NEXT_PHASE === "phase-production-build") return e;
  if (e.NODE_ENV === "production" && !process.env.FAIREST_LOCAL) {
    const missing: string[] = (["DATABASE_URL", "DATA_KEY", "CRON_SECRET"] as const).filter((k) => !e[k]);
    // Without it every reader seems to come from the same connection, and the limits would stop them all.
    if (!process.env.VERCEL && !process.env.TRUSTED_PROXIES?.trim()) missing.push("TRUSTED_PROXIES");
    if (missing.length) throw new Error(`Set ${missing.join(", ")} before starting in production. See docs/deploy.md.`);
  }
  cached = e;
  return e;
}
export function resetEnvForTests() {
  cached = undefined;
}

export const isAdminEmail = (email: string) =>
  env()
    .ADMIN_EMAILS.split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
