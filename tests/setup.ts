import { randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeEach, expect, vi } from "vitest";
import { jar, reports, request } from "./server/request";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": request.agent, "x-forwarded-for": request.ip, "x-vercel-ip-country": request.country, "x-vercel-ip-country-region": request.region, "x-vercel-ip-timezone": request.zone }),
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void (v ? jar.set(k, v) : jar.delete(k)) }),
}));

/** What the app reports as an error happens behind the reader's back, such as a mail that cannot leave. No test may cause one unnoticed. */
beforeEach(() => {
  reports.seen = [];
  vi.spyOn(console, "error").mockImplementation((line: unknown) => void reports.seen.push(String(line)));
});
afterEach(() => expect(reports.seen.filter((l) => l.includes('"level":"error"')), "errors the app reported").toEqual([]));

// By default every file has its own Postgres in memory. With TEST_DATABASE_URL the same
// tests run on a real server, each file in its own new database, as the app does in production.
const server = process.env.TEST_DATABASE_URL;
if (server) {
  const { default: postgres } = await import("postgres");
  const name = `fairest_test_${randomBytes(6).toString("hex")}`;
  const admin = postgres(server, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database ${name}`);
  // Roles belong to the whole server, so files that start together take turns.
  await admin.unsafe("select pg_advisory_lock(726701)");
  const url = new URL(server);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.toString();
  const { closeDatabase, runMigrations } = await import("@/server/db/client");
  await runMigrations();
  await admin.unsafe("select pg_advisory_unlock(726701)");
  afterAll(async () => {
    await closeDatabase();
    // Not "with (force)": that would end the server's own vacuum as well, which our role may not. Postgres waits for the vacuum by itself, and what is still open from this file is closed here.
    await admin.unsafe(`select pg_terminate_backend(pid) from pg_stat_activity where datname = '${name}' and usename = current_user and backend_type = 'client backend'`);
    await admin.unsafe(`drop database ${name}`);
    await admin.end();
  });
}
