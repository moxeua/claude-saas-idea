import "server-only";
import type { Plan } from "@/lib/plans";
import { env } from "../env";
import { Problem, report } from "../errors";
import { limit, TooMany } from "../limits";

/** Mails to strangers one account can cause in a day, as far as its plan goes: twice the voters of a whole year. */
export const mailsPerDay = (plan: Pick<Plan, "voters" | "stop">): number => 2 * (plan.stop ?? plan.voters);

const tell = (key: string, what: string) => report(new Error(`${key === "mail:all" ? "Everybody together" : `Account ${key.slice(5)}`} reached ${what}`), "mail cap");
/**
 * Every code costs money and carries our name, so there is a ceiling for each account and one for everybody together. The second one is
 * set with MAILS_PER_DAY, and the biggest plans reach their share of it first. So we hear about it at half of either ceiling, while there is
 * still time to raise it. Call this last, when nothing else can refuse: a mail that is never sent must not use up a place.
 */
export async function spendMail(workspaceId: string, plan: Pick<Plan, "voters" | "stop">): Promise<void> {
  // One account never gets the whole ceiling, or a flood at one paper would stop the vote of every other one.
  const all = env().MAILS_PER_DAY;
  for (const [key, most] of [[`mail:${workspaceId}`, Math.min(mailsPerDay(plan), Math.ceil(all * 0.6))], ["mail:all", all]] as const) {
    try {
      if ((await limit(key, most, 86_400)) === Math.ceil(most / 2)) await tell(key, `half of the ${most} codes it can send today`);
    } catch (e) {
      if (!(e instanceof TooMany)) throw e;
      if (e.count === most + 1) await tell(key, `the ${most} codes it can send today, and new ones are refused`);
      throw new Problem("Too many codes have been sent today, so we cannot send another one now. Try again tomorrow, or write to the publisher.", "limit");
    }
  }
}
