import type { Metadata } from "next";
import Link from "next/link";
import { Names } from "@/components/desk/names";
import { FinalistsButton, NamesReadyButton } from "@/components/desk/next-step";
import { DownloadLink, Notice } from "@/components/ui";
import { staffBallot } from "@/server/desk";
import { advertiserState } from "@/server/services/advertisers";
import { listNames } from "@/server/services/names";

export const metadata: Metadata = { title: "Names" };

export default async function NamesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, actor, ballot: b, phase } = await staffBallot(id);
  const early = ["draft", "soon", "nominate", "tidy"].includes(phase);
  const [all, list] = await Promise.all([listNames(c.workspace.id, id), early && b.rules.showAdvertisers ? advertiserState(actor, id) : null]);
  const doubts = list?.doubts.length ?? 0;
  const waiting = all.reduce((n, x) => n + x.names.filter((y) => y.status === "proposed").length, 0);
  const empty = all.filter((x) => !x.names.some((y) => y.status === "approved")).length;
  return (
    <>
      {phase === "tidy" && !b.namesReadyAt && (
        <section className="border-t-[3px] border-blue bg-blue-wash px-5 py-6 sm:px-7">
          <h2 className="text-xl">Three steps to a clean ballot</h2>
          <ol className="mt-2 mb-5 max-w-prose list-decimal space-y-1 pl-5">
            <li>Merge the pairs that are the same place, and move what stands in the wrong category.</li>
            <li>Take the most nominated names. Names with the same number as the last one go on too.</li>
            <li>Say that the list is final.{waiting > 0 && ` ${waiting} ${waiting === 1 ? "name is" : "names are"} still waiting for your yes.`}</li>
          </ol>
          <div className="flex flex-wrap items-center gap-3"><FinalistsButton id={id} n={b.rules.finalists} />{waiting === 0 && <NamesReadyButton id={id} empty={empty} late={b.voteFrom! <= new Date()} />}</div>
        </section>
      )}
      {doubts > 0 && <Notice title={doubts === 1 ? "One name looks like one of your advertisers" : `${doubts} names look like one of your advertisers`}>Say on the <Link className="link" href={`/app/ballots/${id}/rules#advertisers`}>rules page</Link> whether it is the same business. That is only possible until voting opens.</Notice>}
      {phase === "settle" && <Notice>Voting has closed, so the names stay. You can still put a spelling right until you finish the count.</Notice>}
      {(phase === "counted" || phase === "winners") && <Notice>The count is finished, so names and spellings stay as they are. If one is wrong, <Link className="link" href="/support">write to us</Link>.</Notice>}
      {phase === "vote" && <Notice>Voting is open. A name can still be taken off with a reason, and put back until voting closes. You can put a spelling right.</Notice>}
      <Names id={id} categories={all} early={early} canRemove={early || phase === "vote"} canSpell={!b.finishedAt} nominated={b.rules.nominations && phase !== "draft" && phase !== "soon"} />
      <p><DownloadLink href={`/app/export/${id}/names`}>Download as a spreadsheet</DownloadLink></p>
    </>
  );
}
