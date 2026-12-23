import "server-only";
import { z } from "zod";

const optional = z.string().trim().optional().transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: optional,
  LOCAL_DATABASE_DIR: z.string().default(".data/pg"),
  DATA_KEY: optional,
  CRON_SECRET: optional,
  /** Set to 1 where the server runs all the time, so it does the hourly jobs itself. */
  RUN_JOBS: optional.transform((v) => v === "1"),
  ADMIN_EMAILS: z.string().default(""),
  RESEND_API_KEY: optional,
  /** Writes every email to this folder as a file, for development and tests. */
  LOCAL_MAIL_DIR: optional,
  EMAIL_FROM: z.string().default("Passmuster <hello@localhost>"),
  SUPPORT_EMAIL: optional,
  LEGAL_NAME: optional,
  LEGAL_ADDRESS: optional,
  /** Shown in the privacy notice, for example "Vercel Inc. (USA), servers in Frankfurt". */
  LEGAL_HOSTING: optional,
  PADDLE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  PADDLE_API_KEY: optional,
  PADDLE_CLIENT_TOKEN: optional,
  PADDLE_WEBHOOK_SECRET: optional,
  PADDLE_PRICE_SOLO_MONTH: optional,
  PADDLE_PRICE_SOLO_YEAR: optional,
  PADDLE_PRICE_TEAM_MONTH: optional,
  PADDLE_PRICE_TEAM_YEAR: optional,
  PADDLE_PRICE_NETWORK_MONTH: optional,
  PADDLE_PRICE_NETWORK_YEAR: optional,
  POSTHOG_KEY: optional,
  POSTHOG_HOST: z.string().url().default("https://eu.i.posthog.com"),
  ERROR_WEBHOOK_URL: optional,
  /** Proxies in front of the app that set x-forwarded-for. Vercel and most hosts count as one. */
  TRUSTED_PROXIES: z.coerce.number().int().min(0).max(5).default(1),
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
  if (e.NODE_ENV === "production" && !process.env.PASSMUSTER_LOCAL) {
    const missing = (["DATABASE_URL", "DATA_KEY", "CRON_SECRET"] as const).filter((k) => !e[k]);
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
