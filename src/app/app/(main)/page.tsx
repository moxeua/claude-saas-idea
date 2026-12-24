import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkButton, PageTitle, Tag, type Tone } from "@/components/ui";
import { PHASE_NAMES, type Phase } from "@/lib/ballot";
import { moment } from "@/lib/dates";
import { many, num } from "@/lib/words";
import { requireStaff } from "@/server/desk";
import { listBallots, listPublications } from "@/server/services/ballots";
import { usedVoters } from "@/server/services/usage";

export const metadata: Metadata = { title: "Ballots" };
const TONE: Record<Phase, Tone> = { draft: "white", soon: "grey", nominate: "blue", tidy: "gold", vote: "blue", settle: "gold", counted: "gold", winners: "ink" };

export default async function BallotsPage() {
  const { workspace, plan } = await requireStaff();
  const [papers, ballots, used] = await Promise.all([listPublications(workspace.id), listBallots(workspace.id), usedVoters(workspace.id)]);
  if (!papers.length || !ballots.length) redirect("/app/start");
  return (
    <>
      <PageTitle action={<><LinkButton look="plain" href="/app/polls/new">New poll</LinkButton><LinkButton href="/app/start">New ballot</LinkButton></>}>Ballots</PageTitle>
      {papers.map((p) => {
        const own = ballots.filter((b) => b.publication.id === p.id);
        return (
          <section key={p.id} aria-label={p.name}>
            {papers.length > 1 && <h2 className="mb-2 text-lg">{p.name}</h2>}
            <ul className="border-t-[3px] border-ink">
              {own.map(({ ballot: b, phase, categories, voters }) => {
                const m = (d: Date | null) => (d ? moment(d, p.timezone) : "");
                const line = { draft: "Not public yet", soon: `Opens ${m(b.rules.nominations ? b.nominateFrom : b.voteFrom)}`, nominate: `Nominations until ${m(b.nominateUntil)}`, tidy: "Check the names, then voting can open", vote: `Voting until ${m(b.voteUntil)}`, settle: "Voting has closed. Finish the count", counted: "Counted. Publish the winners", winners: `Winners published ${m(b.winnersAt)}` }[phase];
                return (
                  <li key={b.id} className="relative grid items-center gap-x-6 gap-y-1 border-b border-line px-1 py-4 hover:bg-field sm:grid-cols-[minmax(0,1fr)_9rem_9rem]">
                    <div>
                      <Link href={`/app/ballots/${b.id}`} className="font-head text-lg font-bold after:absolute after:inset-0">{b.title}</Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted"><Tag tone={TONE[phase]}>{b.removedAt ? "Taken down" : b.kind === "poll" && phase === "vote" ? "Poll running" : PHASE_NAMES[phase]}</Tag>{line}</p>
                    </div>
                    <p className="text-sm tabular-nums sm:text-right">{b.kind === "poll" ? "Poll" : many(categories, "category", "categories")}</p>
                    <p className="text-sm tabular-nums sm:text-right">{phase === "draft" ? "" : many(voters, "voter")}</p>
                  </li>
                );
              })}
              {!own.length && <li className="border-b border-line px-1 py-4 text-muted">No ballot yet.</li>}
            </ul>
          </section>
        );
      })}
      <p className="text-sm text-muted">{num(used)} of {num(plan.plan.voters)} voters this year on the {plan.plan.name} plan. <Link className="link" href="/app/settings/billing">Plan and payment</Link></p>
    </>
  );
}
