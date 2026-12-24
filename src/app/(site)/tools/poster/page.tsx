import type { Metadata } from "next";
import Link from "next/link";
import { PosterMaker } from "@/components/tools/poster";

export const metadata: Metadata = { title: "“Vote for us” poster with a code to scan", description: "Make a poster for your counter: your name, the category, and a code that opens the ballot. Free, no account, for any vote.", alternates: { canonical: "/tools/poster" } };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 print:p-0">
      <div className="no-print">
        <h1 className="max-w-3xl text-3xl sm:text-4xl">“Vote for us” poster</h1>
        <p className="mt-4 mb-10 max-w-prose text-lg">For businesses that were nominated, in any vote, by any paper. Put it on the counter where people wait. No account, and nothing you type is sent to us.</p>
      </div>
      <PosterMaker />
      <section className="mt-20 max-w-prose no-print">
        <h2 className="text-xl">Ask, but do not vote for them</h2>
        <p className="mt-3">Asking customers is what these votes are made for. Two things get businesses into trouble: handing out a tablet on which everyone votes, and giving a discount for a vote. Many votes from one device are often thrown out, and gifts for votes are against the rules of many papers.</p>
        <p className="mt-3">Do you run the vote yourself? With Fairest every nominated business gets its own poster, with the right code on it. <Link className="link" href="/sample">See the sample ballot</Link></p>
      </section>
    </div>
  );
}
