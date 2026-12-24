import type { Metadata } from "next";
import { PhaseRibbon } from "@/components/ballot/frame";
import { VoteForm } from "@/components/ballot/vote-form";
import { shuffled } from "@/lib/ballot";
import { sample } from "@/site/sample";

export const metadata: Metadata = { title: "Sample ballot", description: "Vote on a sample best-of ballot of an invented town. Fill in the ovals, type the code, get your receipt. Nothing is sent or stored.", alternates: { canonical: "/sample" } };

export default function SamplePage() {
  const { ballot, publication, groups } = sample.b;
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      <PhaseRibbon phase="vote" nominations />
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">{ballot.title}</h1>
      <p className="mt-3 max-w-prose text-lg">This sample never closes. A real ballot says here until when readers can vote.</p>
      <p className="mt-3 max-w-prose text-muted">{ballot.intro}</p>
      <div className="pt-10">
        <VoteForm where={["sample", "vote"]} ballotId="sample" title={ballot.title} paper={publication.name} phase="vote" groups={groups.map((g) => ({ ...g, categories: g.categories.map((c) => ({ ...c, nominees: shuffled(c.nominees, "sample") })) }))} min={ballot.rules.minCategories} daily={false} known={null} optIn={`Send me the newsletter of ${publication.name}. I can stop it at any time.`} url="/sample" closes="October 19" demo={{ code: "482913", mark: sample.count.lines.at(-1)!.mark.slice(0, 12) }} />
      </div>
    </div>
  );
}
