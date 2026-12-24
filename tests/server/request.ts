/** Who is asking, in tests. Next's own request helpers do not exist outside a request. */
export const request = { ip: "203.0.113.7", agent: "vitest", country: "US", region: "TX", zone: "America/Chicago" };
export const jar = new Map<string, string>();

/** Lines the app reported as errors in the running test. */
export const reports = { seen: [] as string[] };

/** Takes the errors a test caused on purpose off the list; any other one fails the test. */
export function reported(...parts: string[]): void {
  for (const part of parts) {
    const at = reports.seen.findIndex((l) => l.includes(part));
    if (at < 0) throw new Error(`The app did not report "${part}". It reported: ${reports.seen.join("\n") || "nothing"}`);
    reports.seen.splice(at, 1);
  }
}
