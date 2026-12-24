import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { sha256 } from "./crypto";
import { origin } from "./network";
import { currentUser, listWorkspaces } from "./session";
import { isGone, loadPreview, loadPublic, type PublicBallot } from "./services/public";

export type Shown = { kind: "page"; b: PublicBallot; preview: boolean } | { kind: "gone"; at: Date } | { kind: "down"; paper: string };
/** What stands at a public address, for whoever asks. Staff also see their drafts and practice runs. */
export const shownAt = cache(async (publication: string, slug: string): Promise<Shown> => {
  const b = await loadPublic(publication, slug);
  if (b?.ballot.removedAt) return { kind: "down", paper: b.publication.name };
  if (b) return { kind: "page", b, preview: false };
  const user = await currentUser();
  for (const w of user ? await listWorkspaces(user.id) : []) {
    const own = await loadPreview(w.id, publication, slug);
    if (own) return { kind: "page", b: own, preview: true };
  }
  const gone = await isGone(`${publication}/${slug}`);
  if (gone) return { kind: "gone", at: gone.at };
  notFound();
});
export async function pageAt(publication: string, slug: string): Promise<{ b: PublicBallot; preview: boolean }> {
  const s = await shownAt(publication, slug);
  if (s.kind !== "page") notFound();
  return s;
}
/** The same reader sees the same order again, another reader another one. Nothing is stored for it. */
export const orderSeed = cache(async (ballotId: string) => sha256(`${ballotId}|${(await origin()).address}`).slice(0, 16));
