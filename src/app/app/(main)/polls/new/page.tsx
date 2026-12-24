import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PollForm } from "@/components/desk/poll";
import { PageTitle } from "@/components/ui";
import { toLocal } from "@/lib/dates";
import { requireStaff } from "@/server/desk";
import { listPublications } from "@/server/services/ballots";

export const metadata: Metadata = { title: "New poll" };

export default async function NewPollPage() {
  const { workspace } = await requireStaff();
  const papers = await listPublications(workspace.id);
  if (!papers.length) redirect("/app/start");
  const inAWeek = new Date(new Date().getTime() + 7 * 86_400_000);
  return (
    <>
      <PageTitle lead="One question, up to twelve answers. Counted like a ballot: a confirmed mailbox per vote, the same checks, a count page.">New poll</PageTitle>
      <PollForm papers={papers.map((p) => ({ id: p.id, name: p.name, zone: p.timezone }))} until={`${toLocal(inAWeek, papers[0]!.timezone).slice(0, 10)}T20:00`} />
    </>
  );
}
