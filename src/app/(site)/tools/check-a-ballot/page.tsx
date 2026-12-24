import type { Metadata } from "next";
import Link from "next/link";
import { CheckBallot } from "@/components/tools/check-ballot";

export const metadata: Metadata = { title: "Check a ballot for fake votes", description: "Open the answers of your readers’ choice vote from Google Forms, SurveyMonkey or any other tool. Find repeated mailboxes, throwaway addresses, crowded connections and sudden rises. The file stays on your computer.", alternates: { canonical: "/tools/check-a-ballot" } };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-12 sm:px-6 sm:pt-16">
      <div className="no-print">
        <h1 className="max-w-2xl text-3xl sm:text-4xl">Check a ballot for fake votes</h1>
        <p className="mt-4 mb-9 max-w-prose text-lg">Export the answers from Google Forms, SurveyMonkey or whatever you used. We look for votes that belong together and for wins that came from nowhere.</p>
      </div>
      <CheckBallot />
      <section className="mt-20 grid gap-x-12 gap-y-8 border-t-[3px] border-ink pt-8 no-print sm:grid-cols-2">
        <div>
          <h2 className="text-xl">What it can find</h2>
          <p className="mt-2">One mailbox used again with dots or a plus sign, throwaway addresses, many one-sided ballots from one connection, long ballots that are copies of each other, votes at even intervals, and names that rise suddenly enough to win.</p>
        </div>
        <div>
          <h2 className="text-xl">What it cannot</h2>
          <p className="mt-2">An export says nothing about devices, clocks or places, so it shows less than a live check. Addresses that were never confirmed can be invented freely. And nothing here proves that somebody cheated. <Link className="link" href="/how-the-count-works#misses">How much gets past even the full checks</Link></p>
        </div>
      </section>
    </div>
  );
}
