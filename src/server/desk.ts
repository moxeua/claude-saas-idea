import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { Problem } from "./errors";
import { getBallot } from "./services/ballots";
import { actorOf, requireContext } from "./session";

/** One ballot of the signed-in publisher, for a page. */
export const anyBallot = cache(async (id: string) => {
  const c = await requireContext();
  try {
    return { c, actor: actorOf(c), ...(await getBallot(c.workspace.id, id)) };
  } catch (e) {
    if (e instanceof Problem && e.code === "not_found") notFound();
    throw e;
  }
});
/** The same, for pages that people with the role "seller" may not see. */
export async function staffBallot(id: string) {
  const x = await anyBallot(id);
  if (x.c.role === "seller") redirect(`/app/ballots/${id}/selling`);
  return x;
}
export async function requireStaff() {
  const c = await requireContext();
  if (c.role === "seller") redirect("/app/shops");
  return c;
}
