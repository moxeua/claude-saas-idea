import type { Metadata } from "next";
import { Start } from "@/components/desk/start";
import { requireStaff } from "@/server/desk";
import { listBallots, listPublications } from "@/server/services/ballots";

export const metadata: Metadata = { title: "New ballot" };

export default async function StartPage() {
  const { workspace } = await requireStaff();
  const [papers, ballots] = await Promise.all([listPublications(workspace.id), listBallots(workspace.id)]);
  return <Start papers={papers.map(({ id, name, place }) => ({ id, name, place }))} first={!ballots.length} />;
}
