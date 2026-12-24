import type { Metadata } from "next";
import { CountView } from "@/components/ballot/count-view";
import { PhaseRibbon } from "@/components/ballot/frame";
import { TryIt } from "@/components/site/article";
import { TruthTable } from "@/components/site/truth";
import { sample } from "@/site/sample";

export const metadata: Metadata = { title: "Sample count page", description: "The page that answers “only advertisers win”: how many votes counted, how many did not and why, what the publisher changed, and who paid.", alternates: { canonical: "/sample/count" } };

export default function SampleCount() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      <PhaseRibbon phase="winners" nominations />
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">How the votes were counted</h1>
      <p className="mt-3 max-w-prose text-lg">{sample.b.ballot.title}, by the readers of {sample.b.publication.name}.</p>
      <CountView b={sample.b} c={sample.count} where={null} />
      <section className="mt-16 border-t-[3px] border-gold pt-6" aria-labelledby="truth">
        <h2 id="truth" className="text-2xl">What a real count can never show</h2>
        <p className="mt-2 mb-5 max-w-prose">These voters are invented, so we know which of them cheated. That includes a careful seller of votes who makes no mistake, and whom no check catches. Only the second look brought most of those votes down. How many bought mailboxes would answer such a mail is our guess: one in twenty, against four in ten readers.</p>
        <TruthTable />
      </section>
      <TryIt title="See it with your own categories" text="A practice run fills a private copy of your ballot with 1,200 invented voters and counts them." href="/signup?from=sample" label="Make your ballot" />
    </div>
  );
}
