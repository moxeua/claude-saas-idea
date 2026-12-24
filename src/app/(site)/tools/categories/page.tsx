import type { Metadata } from "next";
import Link from "next/link";
import { CategoryPicker } from "@/components/tools/categories";
import { READY, READY_COUNT } from "@/lib/ready";

export const metadata: Metadata = { title: `${READY_COUNT} categories for a “best of” vote`, description: `A free list of ${READY_COUNT} readers’ choice categories in ${READY.length} groups. Tick the ones that fit your town, then copy them or download a spreadsheet.`, alternates: { canonical: "/tools/categories" } };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-3xl text-3xl sm:text-4xl">{READY_COUNT} categories for a “best of” vote</h1>
      <p className="mt-4 mb-8 max-w-prose text-lg">The questions that local papers commonly ask their town, in {READY.length} groups. Leave out what your town does not have. Three good bakeries make a race, one does not.</p>
      <CategoryPicker />
      <p className="mt-12 max-w-prose">How many are enough? More categories mean more winners to call, and a longer ballot that fewer people finish. <Link className="link" href="/guides/how-many-categories">How many categories should a ballot have?</Link></p>
    </div>
  );
}
