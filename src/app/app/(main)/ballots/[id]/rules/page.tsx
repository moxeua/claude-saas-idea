import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { rulesText } from "@/components/ballot/count-view";
import { Advertisers, RulesForm } from "@/components/desk/rules";
import { Notice } from "@/components/ui";
import { rulesLocked } from "@/lib/ballot";
import { moment, toLocal } from "@/lib/dates";
import { withWorkspace } from "@/server/db/client";
import { advertisers } from "@/server/db/schema";
import { staffBallot } from "@/server/desk";
import { env } from "@/server/env";
import { readTree } from "@/server/services/ballots";

export const metadata: Metadata = { title: "Rules and dates" };
const DAY = 86_400_000;

export default async function RulesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, ballot: b, publication: p, phase } = await staffBallot(id);
  const m = (d: Date) => moment(d, p.timezone);
  if (rulesLocked(phase))
    return (
      <div className="grid gap-6">
        <Notice title="The rules are locked since voting opened">Everybody who voted relied on them. The closing date can still move later, on the <Link className="link" href={`/app/ballots/${id}`}>overview</Link>.</Notice>
        <ul className="max-w-prose list-disc space-y-2 pl-5">
          {b.nominateFrom && b.nominateUntil && <li>Nominations {m(b.nominateFrom)} to {m(b.nominateUntil)}.</li>}
          <li>Voting {m(b.voteFrom!)} to {m(b.voteUntil!)}.</li>
          {rulesText(b.rules).map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
    );
  const [list] = await withWorkspace(c.workspace.id, (tx) => tx.select({ entries: advertisers.entries }).from(advertisers).where(eq(advertisers.ballotId, id)));
  const tree = await readTree(c.workspace.id, id);
  // A plan to start from: two weeks to get ready, two to nominate, one to tidy up, two to vote.
  const now = new Date().getTime();
  const day = (n: number, hour: string) => `${toLocal(new Date(now + n * DAY), p.timezone).slice(0, 10)}T${hour}`;
  const local = (d: Date | null, n: number, hour: string) => (d ? toLocal(d, p.timezone) : day(n, hour));
  return (
    <>
      <RulesForm id={id} zone={p.timezone} address={`${new URL(env().APP_URL).host}/${p.slug}`} open={b.publishedAt !== null} started={phase === "nominate" || phase === "tidy"} places={tree.reduce((n, g) => n + g.categories.length, 0)}
        setup={{ title: b.title, intro: b.intro, slug: b.slug, rules: b.rules, dates: { nominateFrom: local(b.nominateFrom, 14, "08:00"), nominateUntil: local(b.nominateUntil, 28, "20:00"), voteFrom: local(b.voteFrom, 35, "08:00"), voteUntil: local(b.voteUntil, 49, "20:00") } }} />
      {b.rules.showAdvertisers && <Advertisers id={id} entries={list?.entries ?? null} />}
    </>
  );
}
