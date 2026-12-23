import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { sameText } from "./crypto";
import { env } from "./env";
import { Problem } from "./errors";
import { openByToken, type ClientView, type Delivery } from "./services/deliveries";
import { currentUser, listWorkspaces } from "./session";

const HOURS = 12;
const cookieName = (d: Delivery) => `pm_open_${d.id.slice(0, 8)}`;
// The passcode hash is part of the signature, so a new passcode ends old visits.
const sign = (d: Delivery, until: number) => `${until}.${createHmac("sha256", env().DATA_KEY ?? "dev").update(`open:${d.id}:${d.passcodeHash}:${until}`).digest("base64url")}`;

export async function rememberPasscode(d: Delivery): Promise<void> {
  const until = Date.now() + HOURS * 3_600_000;
  (await cookies()).set(cookieName(d), sign(d, until), { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/d/", expires: new Date(until) });
}

async function unlocked(d: Delivery): Promise<boolean> {
  if (!d.passcodeHash) return true;
  const value = (await cookies()).get(cookieName(d))?.value ?? "";
  const until = Number(value.split(".")[0]);
  return until > Date.now() && sameText(value, sign(d, until));
}

export interface Visit {
  view: ClientView;
  locked: boolean;
  /** A member of the sender's workspace is looking. They must not decide for the client. */
  sender: boolean;
}

export const visit = cache(async (token: string): Promise<Visit | null> => {
  const view = await openByToken(token);
  if (!view) return null;
  const user = await currentUser();
  const sender = user ? (await listWorkspaces(user.id)).some((w) => w.id === view.actor.workspaceId) : false;
  return { view, locked: !(await unlocked(view.delivery)), sender };
});

export async function requireVisit(token: string): Promise<Visit> {
  const v = await visit(token);
  if (!v) throw new Problem("This link is no longer available. Ask the sender for a new one.", "not_found");
  if (v.locked) throw new Problem("Enter the passcode again. The page was open for a long time.", "forbidden");
  return v;
}
