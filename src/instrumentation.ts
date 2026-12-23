/** Runs once when a server process starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { env } = await import("@/server/env");
  const { DATABASE_URL, RUN_JOBS } = env();
  // On Vercel the build applies migrations, because functions start too often for that.
  if (DATABASE_URL && !process.env.VERCEL) {
    const { runMigrations } = await import("@/server/db/client");
    const applied = await runMigrations();
    if (applied.length) console.log(`Migrations applied: ${applied.join(", ")}`);
  }
  if (RUN_JOBS) {
    const { runJobs } = await import("@/server/services/jobs");
    const { report } = await import("@/server/errors");
    const run = () => void runJobs().catch((e) => report(e, "jobs"));
    setTimeout(run, 60_000).unref();
    setInterval(run, 3_600_000).unref();
  }
}
