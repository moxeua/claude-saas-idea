import type { Metadata } from "next";
import Link from "next/link";
import { BallotNav } from "@/components/app/tabs";
import { PracticeBar } from "@/components/desk/practice";
import { Notice } from "@/components/ui";
import { anyBallot } from "@/server/desk";
import { deskNumbers } from "@/server/services/desk";

type P = { params: Promise<{ id: string }>; children: React.ReactNode };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { ballot } = await anyBallot((await params).id);
  return { title: { default: ballot.title, template: `%s, ${ballot.title} | Fairest` } };
}

export default async function BallotLayout({ params, children }: P) {
  const { c, ballot: b, publication: p } = await anyBallot((await params).id);
  const waiting = c.role === "seller" ? { names: 0, voters: 0 } : await deskNumbers(c.workspace.id, b.id);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
      {b.practiceOf && <PracticeBar id={b.id} original={b.practiceOf} />}
      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div className="min-w-0">
            <p className="text-sm text-muted">{p.name}</p>
            <h1 className="text-2xl sm:text-3xl">{b.title}</h1>
          </div>
          <Link className="link py-2 font-semibold" href={`/${p.slug}/${b.slug}`} target="_blank">{b.publishedAt || b.practiceOf ? "Open what readers see" : "Look at the draft"}</Link>
        </div>
        <BallotNav id={b.id} poll={b.kind === "poll"} seller={c.role === "seller"} practice={Boolean(b.practiceOf)} names={waiting.names} voters={waiting.voters} />
      </div>
      {b.removedAt && <Notice kind="problem" title="This ballot was taken down">Readers cannot see it at the moment. Write to support to talk about it.</Notice>}
      {children}
    </div>
  );
}
