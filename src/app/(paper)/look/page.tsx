import type { Metadata } from "next";
import { SecondLook } from "@/components/ballot/second-look";
import { readLookLink } from "@/server/services/voting";

export const metadata: Metadata = { title: "Did you vote?", robots: { index: false, follow: false } };

export default async function LookPage({ searchParams }: { searchParams: Promise<{ v?: string; s?: string }> }) {
  const { v, s } = await searchParams;
  const row = typeof v === "string" && typeof s === "string" ? await readLookLink(v, s) : null;
  return (
    <main id="main" className="mx-auto max-w-lg px-4 pt-16">
      {row ? <SecondLook v={v!} s={s!} title={row.title} paper={row.paper} late={Boolean(row.finished_at)} answered={Boolean(row.look_answered_at)} /> : (
        <>
          <h1 className="text-3xl">This link is not valid</h1>
          <p className="mt-3 text-muted">Copy the whole link from the mail and try again.</p>
        </>
      )}
    </main>
  );
}
