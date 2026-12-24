import type { Metadata } from "next";
import { after } from "next/server";
import { CountView, phaseLead } from "@/components/ballot/count-view";
import { pathOf, PhaseRibbon } from "@/components/ballot/frame";
import { ended } from "@/lib/words";
import { countPage } from "@/server/services/countpage";
import { practiceSeen } from "@/server/services/practice";
import { phaseNow } from "@/server/services/public";
import { pageAt, shownAt } from "@/server/visit";

type P = { params: Promise<{ publication: string; ballot: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind !== "page") return { title: "Count", robots: { index: false } };
  return { title: { absolute: `How the votes were counted: ${s.b.ballot.title}` }, description: `Every vote of ${s.b.ballot.title} by ${s.b.publication.name}: how many were counted, held and set aside, why, and who changed what.`, alternates: { canonical: `${pathOf(s.b)}/count` }, robots: s.preview ? { index: false } : undefined };
}
export default async function CountPage({ params }: P) {
  const { publication, ballot } = await params;
  const { b, preview } = await pageAt(publication, ballot);
  const phase = phaseNow(b.ballot);
  const c = await countPage(b);
  const done = ["settle", "counted", "winners"].includes(phase);
  if (b.ballot.practiceOf && (phase === "counted" || phase === "winners")) after(() => practiceSeen(b.ballot.workspaceId, b.ballot.id));
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      {b.ballot.kind === "ballot" && <PhaseRibbon phase={phase} nominations={b.ballot.rules.nominations} />}
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">How the votes {phase === "winners" || phase === "counted" ? "were" : "are"} counted</h1>
      <p className="mt-3 max-w-prose text-lg">{phaseLead[phase] ?? (done ? `${b.ballot.title}, by the readers of ${b.publication.name}.` : `${ended(b.ballot.title)} This page fills up as the vote goes on.`)}</p>
      <CountView b={b} c={c} where={preview && !b.ballot.practiceOf ? null : [b.publication.slug, b.ballot.slug]} />
    </div>
  );
}
