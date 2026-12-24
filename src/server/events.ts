import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { database } from "./db/client";
import { events } from "./db/schema";
import { env } from "./env";
import { caller } from "./limits";

export const EVENT_NAMES = [
  "page_seen", "tool_used", "ready_opened", "ready_taken", "signed_up", "address_confirmed", "signed_in", "ballot_created", "practice_run", "ballot_published", "voters_25", "count_finished", "winners_published", "ballot_repeated",
  "poll_created", "money_line_off", "limit_reached", "order_placed", "order_paid", "shop_claimed", "second_look", "export_made", "invite_sent", "person_joined",
  "checkout_opened", "plan_started", "plan_changed", "payment_failed", "plan_cancelled", "refund_asked", "support_asked", "report_received", "voter_erased", "workspace_deleted", "account_deleted",
] as const;
export type EventName = (typeof EVENT_NAMES)[number];
type Props = Record<string, string | number | boolean | null>;

/** Never put names or emails in props. Voters are not counted here: see the counts table. */
export async function track(name: EventName, who: { workspaceId?: string | null; userId?: string | null; visitor?: string | null; path?: string | null } = {}, props: Props = {}): Promise<void> {
  try {
    const db = await database();
    await db.insert(events).values({ name, workspaceId: who.workspaceId ?? null, userId: who.userId ?? null, visitor: who.visitor ?? null, path: who.path ?? null, props });
    const { POSTHOG_KEY, POSTHOG_HOST } = env();
    if (POSTHOG_KEY) {
      void fetch(`${POSTHOG_HOST}/capture/`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ api_key: POSTHOG_KEY, event: name, distinct_id: who.userId ?? who.visitor ?? "server", properties: { ...props, workspace: who.workspaceId ?? undefined, $process_person_profile: false } }),
        signal: AbortSignal.timeout(3000),
      }).catch(() => {});
    }
  } catch (e) {
    console.error("event not recorded", name, e instanceof Error ? e.message : e);
  }
}

/**
 * Counts visitors without a cookie: a hash of address, browser and today's date.
 * It cannot follow anyone from one day to the next.
 */
export async function visitorCode(): Promise<string> {
  const h = await headers();
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update([day, env().DATA_KEY ?? "dev", await caller(), h.get("user-agent") ?? ""].join("|")).digest("base64url").slice(0, 16);
}
