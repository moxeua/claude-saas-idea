import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { WinnerList } from "@/components/ballot/winners";
import { FinishButton, FirstPlaces, KeepHeld, Paper, PublishWinners, Rises, ShareWinners } from "@/components/desk/count";
import { PracticeButton } from "@/components/desk/practice";
import { Split } from "@/components/desk/split";
import { cx, DownloadLink, Empty, LinkButton, Notice, Scroll } from "@/components/ui";
import { moment } from "@/lib/dates";
import { many, num } from "@/lib/words";
import { withWorkspace } from "@/server/db/client";
import { paperVotes } from "@/server/db/schema";
import { staffBallot } from "@/server/desk";
import { env } from "@/server/env";
import { readTree } from "@/server/services/ballots";
import { progress } from "@/server/services/count";
import { listLooks } from "@/server/services/looks";
import { practiceTruth } from "@/server/services/practice";
import { loadPreview } from "@/server/services/public";
import { withoutSmall } from "@/server/services/result";
import { mustUpgrade, usedVoters } from "@/server/services/usage";

export const metadata: Metadata = { title: "Count and winners" };

function Part({ n, title, lead, children, done }: { n: number; title: string; lead: React.ReactNode; children?: React.ReactNode; done?: boolean }) {
  return (
    <section className="border-t-[3px] border-ink pt-5">
      <h2 className="text-xl"><span className="mr-3 text-muted">{n}</span>{title}</h2>
      <div className={cx("mt-1 max-w-prose text-muted", Boolean(children) && "mb-4")}>{lead}</div>
      {!done && children}
    </section>
  );
}

export default async function CountDeskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, actor, ballot: b, publication: p, phase } = await staffBallot(id);
  const ws = c.workspace.id;
  const practice = Boolean(b.practiceOf);
  const at = (x: string) => `/app/ballots/${id}${x}`;
  const open = phase === "settle";
  if (!open && phase !== "counted" && phase !== "winners" && phase !== "vote")
    return <Empty title="The count starts when voting has closed" action={!practice && <PracticeButton id={id}>Try it with invented voters</PracticeButton>}>Until then you can see how a count works, with 1,200 invented voters, some of them bought.</Empty>;
  const [n, rises, firsts, truth, used] = await Promise.all([progress(ws, id), listLooks(actor, id, "rise"), listLooks(actor, id, "first"), practice ? practiceTruth(ws, id) : [], usedVoters(ws)]);
  const paper = b.rules.paper === "none" ? [] : await (async () => {
    const [tree, rows] = [await readTree(ws, id), await withWorkspace(ws, (tx) => tx.select().from(paperVotes).where(eq(paperVotes.ballotId, id)))];
    const votes = new Map<string, number>(rows.map((r) => [r.nomineeId, r.votes]));
    return tree.flatMap((g) => g.categories.map((x) => ({ name: x.name, names: x.nominees.map((y) => ({ ...y, votes: votes.get(y.id) ?? 0 })) })));
  })();
  const paperFixed = open && b.rules.paper === "counted" && firsts.length > 0;
  const paperPart = paper.length > 0 && <Part n={phase === "vote" ? 1 : 3} title="Paper votes" lead={b.rules.paper === "counted" ? "Type in the totals from your print edition. They count, and the count page shows what they changed." : "Type in the totals from your print edition. They are shown apart and do not count."}>{paperFixed && <p className="mb-3 max-w-prose text-sm text-muted">The voters of the first places were asked, so these numbers stay as they are.</p>}<Paper id={id} groups={paper} open={(open && !paperFixed) || phase === "vote"} /></Part>;
  if (phase === "vote")
    return (
      <>
        <Notice title="Voting is still open">The count starts on {moment(b.voteUntil!, p.timezone)}. {paper.length > 0 ? "Paper votes can be typed in already." : "Held voters can be looked at already."} <Link className="link" href={at("/voters")}>Voters</Link></Notice>
        {paperPart}
        <div><PracticeButton id={id}>See how a count works, with invented voters</PracticeButton></div>
      </>
    );
  const undecided = rises.filter((r) => !r.outcome).length;
  const waiting = [...rises, ...firsts].filter((x) => !x.outcome && x.look?.waiting).map((x) => x.settleFrom!).sort((x, y) => y.getTime() - x.getTime())[0];
  const over = !practice && mustUpgrade(c.plan.plan, used);
  const r = b.result && withoutSmall(b.result);
  const riseLines = rises.map((x) => ({ id: x.id, category: x.category, outcome: x.outcome, look: x.look, asked: x.askedAt !== null, from: x.settleFrom && !practice ? moment(x.settleFrom, p.timezone) : null, detail: x.detail && { ...x.detail, when: `${moment(x.detail.from, p.timezone)} to ${moment(x.detail.to, p.timezone)}` } }));
  const preview = phase === "settle" ? null : await loadPreview(ws, p.slug, b.slug);
  const url = `${env().APP_URL}/${p.slug}/${b.slug}/winners`;
  return (
    <>
      <div className="grid items-center gap-x-14 gap-y-6 md:grid-cols-2">
        <Split {...n.voters} final={!open} />
        {open ? <p className="max-w-prose">Voting has closed and every voter was compared with all others once more. Go through the parts below, then finish the count. <b>Until then nobody knows who is ahead, and that is the point.</b></p>
          : r && (
          <dl className="grid gap-2">
            {[[num(r.votes.counted), "votes counted"], [String(r.staff.places), `${r.staff.places === 1 ? "place" : "places"} changed by your decisions`], [String(r.heldCategories), `${r.heldCategories === 1 ? "category" : "categories"} where held votes could have changed a place`], ...(r.paper.votes ? [[String(r.paper.places), "places changed by paper votes"]] : [])].map(([x, t]) => <div key={t} className="flex items-baseline gap-3 border-b border-line pb-2"><dd className="order-1 min-w-16 font-head text-xl font-bold tabular-nums">{x}</dd><dt className="order-2">{t}</dt></div>)}
          </dl>
        )}
      </div>

      {truth.length > 0 && (
        <section className="border-t-[3px] border-gold pt-5">
          <h2 className="text-xl">What a real count can never show you</h2>
          <p className="mt-1 mb-4 max-w-prose text-muted">We invented these voters, so here we know who cheated. The last two rows of cheats are somebody who sells votes from real mailboxes. No check finds those. Bought in a hurry they show as a sudden rise. Bought slowly they show nowhere, until you ask the voters of every first place.</p>
          <Scroll label="Invented voters and what became of them">
            <table className="w-full min-w-xl">
              <thead><tr className="border-b-2 border-ink text-sm"><th className="cell pl-0">Invented voters</th><th className="cell text-right">All</th><th className="cell text-right">Counted</th><th className="cell text-right">Held</th><th className="cell text-right">Set aside</th></tr></thead>
              <tbody>{[...truth].sort((x, y) => Number(x.cheat) - Number(y.cheat)).map((t) => <tr key={t.kind} className="border-b border-line"><th scope="row" className="cell pl-0 font-normal">{t.cheat && <b className="text-red-ink">Cheats: </b>}{t.label}</th>{[t.all, t.counted, t.held, t.aside].map((x, i) => <td key={i} className={cx("cell text-right", t.cheat && i === 1 && x > 0 && "font-bold text-red-ink")}>{num(x)}</td>)}</tr>)}</tbody>
            </table>
          </Scroll>
        </section>
      )}

      {open && (
        <>
          <Part n={1} title="Held voters" lead={n.voters.held ? <>{many(n.voters.held, "voter")} looked odd, but not odd enough to set aside. Whoever stays held is not counted, and the count page says how much that could have changed.</> : "Nobody is waiting for a decision."}>
            {n.voters.held > 0 && <div className="flex flex-wrap items-center gap-3"><LinkButton size="sm" href={at("/voters?show=check")}>Look at them</LinkButton><KeepHeld id={id} n={n.voters.held} /></div>}
          </Part>
          <Part n={2} title="Sudden rises" lead={rises.length ? <>{rises.length === 1 ? "One sudden rise decides a place." : `${rises.length} sudden rises decide a place.`} You see the category, not the name, so nobody can say you picked on a business.</> : "No sudden rise decides a place."}>
            {rises.length > 0 && <Rises id={id} open rows={riseLines} practice={practice} />}
          </Part>
          {paperPart}
          <Part n={paper.length > 0 ? 4 : 3} title="First places" lead={<>Votes that were bought slowly look like all others. But a bought mailbox does not answer a question, and a reader often does. So ask, best on the day voting closes: most people answer within two days.</>}>
            <FirstPlaces id={id} open practice={practice} paper={b.rules.paper === "counted"} when={firsts[0]?.askedAt && !practice ? moment(firsts[0].askedAt, p.timezone) : null} rows={firsts.map((x) => ({ id: x.id, category: x.category, outcome: x.outcome, more: x.more, look: x.look!, from: x.settleFrom && !practice ? moment(x.settleFrom, p.timezone) : null }))} />
          </Part>
          <section className="border-t-[3px] border-blue bg-blue-wash px-5 py-6 sm:px-7">
            <h2 className="text-xl">Finish the count</h2>
            <p className="mt-1 mb-4 max-w-prose">After this button nothing can change any more, also not the spelling of a name. You see the winners first, and readers when you publish.</p>
            <FinishButton id={id} held={n.voters.held} rises={undecided} firsts={firsts.filter((x) => !x.outcome && x.look?.says === "fewer").length} waiting={practice ? null : waiting ? moment(waiting, p.timezone) : null} />
          </section>
        </>
      )}

      {phase === "counted" && (
        <section className="border-t-[3px] border-blue bg-blue-wash px-5 py-6 sm:px-7">
          <h2 className="text-xl">{practice ? "See what readers would see" : "Publish the winners"}</h2>
          {over ? <><p className="mt-1 mb-4 max-w-prose">{num(used)} readers voted this year, and the {c.plan.plan.name} plan covers {num(c.plan.plan.voters)}. Move to the plan that fits, and the winners go up at once. Nothing is lost meanwhile.</p><LinkButton href="/app/settings/billing">See plans</LinkButton></>
            : <><p className="mt-1 mb-4 max-w-prose">{practice ? "Publishing a practice run shows it to you only, with the winners page and the count page as readers get them." : "The list below is what goes up, with the count page next to it. Print first if your paper comes out later."}</p><PublishWinners id={id} practice={practice} /></>}
        </section>
      )}
      {phase === "winners" && (
        <section className="grid max-w-2xl gap-4">
          {practice ? <p className="flex flex-wrap gap-3"><LinkButton href={`/${p.slug}/${b.slug}/count`} target="_blank">Open the count page</LinkButton><LinkButton look="plain" href={`/${p.slug}/${b.slug}/winners`} target="_blank">Open the winners</LinkButton></p> : <ShareWinners url={url} />}
        </section>
      )}
      {!open && r && preview && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-ink pt-5">
            <h2 className="text-2xl">Winners</h2>
            {!practice && <span className="flex flex-wrap gap-2"><DownloadLink href={`/app/export/${id}/winners`}>Spreadsheet</DownloadLink><DownloadLink href={`/app/export/${id}/print`}>Text for print</DownloadLink><DownloadLink href={`/app/export/${id}/votes`}>All votes added up</DownloadLink></span>}
          </div>
          <WinnerList b={{ ballot: b, publication: p, groups: preview.groups }} result={r} links={false} />
        </section>
      )}
      {!open && rises.length > 0 && (
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="mb-4 text-xl">The sudden rises, now with hour and size</h2>
          <Rises id={id} open={false} rows={riseLines} practice={practice} />
        </section>
      )}
    </>
  );
}
