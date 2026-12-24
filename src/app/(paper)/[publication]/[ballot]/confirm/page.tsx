import type { Metadata } from "next";
import { ConfirmLink } from "@/components/ballot/confirm-link";
import { pathOf } from "@/components/ballot/frame";
import { moment } from "@/lib/dates";
import { env } from "@/server/env";
import { phaseNow } from "@/server/services/public";
import { shownAt } from "@/server/visit";

export const metadata: Metadata = { title: "Confirm your ballot", robots: { index: false, follow: false } };

export default async function ConfirmPage({ params, searchParams }: { params: Promise<{ publication: string; ballot: string }>; searchParams: Promise<{ t?: string }> }) {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind !== "page") return null;
  const { b } = s;
  const { t } = await searchParams;
  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
      <ConfirmLink token={typeof t === "string" ? t : ""} where={[b.publication.slug, b.ballot.slug]} title={b.ballot.title} paper={b.publication.name} url={env().APP_URL + pathOf(b)} daily={b.ballot.rules.frequency === "daily"} phase={phaseNow(b.ballot) === "nominate" ? "nominate" : "vote"} closes={b.ballot.voteUntil ? moment(b.ballot.voteUntil, b.publication.timezone) : ""} />
    </div>
  );
}
