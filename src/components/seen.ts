/** Counts a visit or a tool use. No cookie, no file contents, no personal data. */
export function seen(name: "page_viewed" | "tool_started" | "tool_completed", props: Record<string, string | number> = {}) {
  try {
    navigator.sendBeacon("/api/seen", new Blob([JSON.stringify({ name, path: location.pathname, props })], { type: "application/json" }));
  } catch {
    // Counting is never worth an error.
  }
}
