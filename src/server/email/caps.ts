import "server-only";
import type { Plan } from "@/lib/plans";
import { env } from "../env";
import { Problem, report } from "../errors";
import { limit, TooMany } from "../limits";

/** Codes one account can send in a day. Every plan can fill its whole year in one day twice over, so an honest rush never gets here. */
export const mailsPerDay = (plan: Pick<Plan, "voters" | "stop">): number => 2 * (plan.stop ?? plan.voters);

/**
 * Every code costs money and carries our name, so there is a ceiling for each account and one for everybody together. The second one is
 * set with MAILS_PER_DAY. Reaching either is reported once, because it is an attack or a very good day.
 */
export async function spendMail(workspaceId: string, plan: Pick<Plan, "voters" | "stop">): Promise<void> {
  for (const [key, most] of [[`mail:${workspaceId}`, mailsPerDay(plan)], ["mail:all", env().MAILS_PER_DAY]] as const) {
    try {
      await limit(key, most, 86_400);
    } catch (e) {
      if (!(e instanceof TooMany)) throw e;
      if (e.count === most + 1) await report(new Error(key === "mail:all" ? `All accounts together reached ${most} codes today` : `Account ${workspaceId} reached ${most} codes today`), "mail cap");
      throw new Problem("Too many codes have been sent today, so we cannot send another one now. Try again tomorrow, or write to the publisher.", "limit");
    }
  }
}
