import type { Metadata } from "next";
import { datesLine, pathOf } from "@/components/ballot/frame";
import { Grow } from "@/components/ballot/grow";
import { ballotForm } from "@/components/ballot/make-form";
import { VoteForm } from "@/components/ballot/vote-form";
import { WinnerList } from "@/components/ballot/winners";
import { ownStyle } from "@/lib/colour";
import { countUp, phaseNow } from "@/server/services/public";
import { countPage } from "@/server/services/countpage";
import { shownAt } from "@/server/visit";

export const metadata: Metadata = { title: "Ballot", robots: { index: false } };

/** The ballot inside a publisher's own page. Links that leave it open in a new tab. */
export default async function EmbedPage({ params }: { params: Promise<{ publication: string; ballot: string }> }) {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind !== "page") return <main id="main" data-embed className="p-4">This ballot is not online any more.</main>;
  const { b, preview } = s;
  const phase = phaseNow(b.ballot);
  if (!preview) await countUp(b.ballot, b.publication.timezone, "ballot_viewed");
  const { result } = phase === "winners" ? await countPage(b) : { result: null };
  return (
    <main id="main" data-embed className="px-4 py-6" style={ownStyle(b.publication.color)}>
      <Grow />
      <h1 className="text-2xl">{b.ballot.title}</h1>
      <p className="mt-1 mb-8">{datesLine(b, phase)}</p>
      {phase === "vote" || phase === "nominate" ? <VoteForm {...await ballotForm(b, preview, true)} /> : result ? <WinnerList b={b} result={result} /> : null}
      <p className="mt-8 border-t border-line pt-3 text-sm text-muted"><a className="underline underline-offset-4" target="_blank" rel="noopener" href={`${pathOf(b)}/count`}>How the votes are counted</a> by <a className="font-semibold text-ink underline underline-offset-4" target="_blank" rel="noopener" href="/?utm_source=embed">Fairest</a></p>
    </main>
  );
}
