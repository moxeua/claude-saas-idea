import "server-only";
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { sameText } from "../crypto";
import { database } from "../db/client";
import { supportMessages, users } from "../db/schema";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { track } from "../events";
import { emailField } from "./accounts";

export const SUPPORT_TOPICS = ["A question before signing up", "Something does not work", "Plans and payment", "Data and privacy", "An idea", "Something wrong on a ballot"] as const;
export const supportSchema = z.object({
  email: emailField,
  topic: z.enum(SUPPORT_TOPICS, { message: "Choose a topic." }),
  message: z.string().trim().min(10, "Write a little more, so we can help.").max(4_000, "Keep it under 4,000 characters."),
});

export async function askSupport(input: z.input<typeof supportSchema>, who: { userId?: string | null; workspaceId?: string | null } = {}): Promise<void> {
  const d = supportSchema.parse(input);
  await (await database()).insert(supportMessages).values({ ...d, userId: who.userId ?? null, workspaceId: who.workspaceId ?? null });
  const { SUPPORT_EMAIL, ADMIN_EMAILS } = env();
  const inbox = SUPPORT_EMAIL ?? ADMIN_EMAILS.split(",")[0]?.trim();
  if (inbox) await sendEmail(inbox, "supportNew", { from: d.email, topic: d.topic, message: d.message }, { replyTo: d.email });
  await sendEmail(d.email, "supportReceived", { topic: d.topic });
  await track("support_asked", who, { topic: d.topic });
}

// ---- Stopping tips without signing in ----

const signature = (userId: string) => createHmac("sha256", env().DATA_KEY ?? "dev").update(`tips:${userId}`).digest("base64url").slice(0, 32);
export const stopTipsLink = (userId: string) => `${env().APP_URL}/unsubscribe?u=${userId}&s=${signature(userId)}`;
export async function stopTips(userId: string, given: string): Promise<boolean> {
  if (!z.uuid().safeParse(userId).success || !sameText(given, signature(userId))) return false;
  await (await database()).update(users).set({ tipsOptOut: true }).where(eq(users.id, userId));
  return true;
}
