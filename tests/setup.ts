import { randomBytes } from "node:crypto";
import { afterAll } from "vitest";

// By default every file has its own Postgres in memory. With TEST_DATABASE_URL the same
// tests run on a real server, each file in its own new database, as the app does in production.
const server = process.env.TEST_DATABASE_URL;
if (server) {
  const { default: postgres } = await import("postgres");
  const name = `passmuster_test_${randomBytes(6).toString("hex")}`;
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
    await admin.unsafe(`drop database ${name} with (force)`);
    await admin.end();
  });
}
