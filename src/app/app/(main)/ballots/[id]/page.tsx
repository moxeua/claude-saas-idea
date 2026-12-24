import type { Metadata } from "next";
import Link from "next/link";
import { Days } from "@/components/desk/days";
import { ExtendVoting, PublishButton, RunAgain } from "@/components/desk/next-step";
import { PracticeButton } from "@/components/desk/practice";
import { Split } from "@/components/desk/split";
import { ConfirmButton } from "@/components/forms";
import { cx, LinkButton, Notice } from "@/components/ui";
import { deleteDraftAction } from "@/app/app/desk-actions";
import { longDate, moment, toLocal } from "@/lib/dates";
import { many, num } from "@/lib/words";
import { staffBallot } from "@/server/desk";
import { missing, readTree } from "@/server/services/ballots";
import { progress } from "@/server/services/count";
import { daily } from "@/server/services/desk";
import { listReports } from "@/server/services/names";
import { mustUpgrade, usedVoters } from "@/server/services/usage";
import { Reports } from "@/components/desk/reports";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Overview" };

function Step({ done, title, children, href, go, action }: { done?: boolean; title: string; children?: React.ReactNode; href?: string; go?: string; action?: React.ReactNode }) {
  return (
    <li className="flex gap-4 border-b border-line py-4">
      <span className="oval mt-1" data-on={done || undefined} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h3 className={cx("text-lg", done && "font-semibold")}>{href ? <Link className="underline-offset-4 hover:underline" href={href}>{title}</Link> : title}{done && <span className="sr-only"> (done)</span>}</h3>
        {children && <div className="mt-0.5 text-muted">{children}</div>}
        {(action || (href && go)) && <div className="mt-3">{action ?? <LinkButton size="sm" look={done ? "quiet" : "plain"} className={done ? "-ml-3" : undefined} href={href!}>{go}</LinkButton>}</div>}
      </div>
    </li>
  );
}
const Head = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t-[3px] border-blue bg-blue-wash px-5 py-6 sm:px-7">
    <h2 className="text-2xl">{title}</h2>
    <div className="mt-2 grid max-w-prose gap-4">{children}</div>
  </section>
);

export default async function OverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, ballot: b, publication: p, phase } = await staffBallot(id);
  const at = (x: string) => `/app/ballots/${id}${x}`;
  if (b.practiceOf) redirect(at("/count"));
  const m = (d: Date | null) => (d ? moment(d, p.timezone) : "a date to be set");
  const [tree, numbers, nominating, traffic, reports, used] = await Promise.all([readTree(c.workspace.id, id), progress(c.workspace.id, id), progress(c.workspace.id, id, "nominate"), daily(c.workspace.id, id, p.timezone), listReports(c.workspace.id, id), usedVoters(c.workspace.id)]);
  const cats = tree.flatMap((g) => g.categories);
  const named = cats.reduce((n, x) => n + x.nominees.length, 0);
  const left = missing(b, tree);
  const over = mustUpgrade(c.plan.plan, used);
  const opens = (b.rules.nominations ? b.nominateFrom : b.voteFrom) ?? new Date();
  const what = b.rules.nominations ? "Nominations open" : "Voting opens";
  const first = opens.getTime() <= new Date().getTime() ? `${what} at once.` : `${what} on ${longDate(opens, p.timezone)}.`;
  return (
    <>
      {over && phase !== "winners" && <Notice kind="warning" title={`${num(used)} readers voted this year`} action={<LinkButton size="sm" look="plain" href="/app/settings/billing">See plans</LinkButton>}>The {c.plan.plan.name} plan covers {num(c.plan.plan.voters)}. {c.plan.plan.stop ? `New voters are turned away at ${num(c.plan.plan.stop)}, and winners` : "Everybody can keep voting, but winners"} go up only on a plan that fits.</Notice>}
      <Reports rows={reports.map((r) => ({ id: r.r.id, name: r.name ?? "A name", kind: r.r.kind, message: r.r.message, email: r.r.email, at: m(r.r.createdAt) }))} href={at("/names")} />
      {phase === "draft" && (
        <>
          <section>
            <h2 className="text-2xl">Before readers see it</h2>
            <ol className="mt-3 border-t-[3px] border-ink">
              <Step done={cats.length > 0} title="Categories" href={at("/categories")} go={cats.length ? "Change the categories" : "Choose the categories"}>{cats.length ? `${many(cats.length, "category", "categories")} in ${many(tree.length, "group")}, ${named ? many(named, "name") : "no names yet"}` : "Take a ready list, or paste last year’s."}</Step>
              <Step done={Boolean(b.voteFrom)} title="Rules and dates" href={at("/rules")} go={b.voteFrom ? "Change the rules and dates" : "Set the dates"}>{b.voteFrom ? <>{b.rules.nominations && <>Nominations {m(b.nominateFrom)} to {m(b.nominateUntil)}<br /></>}Voting {m(b.voteFrom)} to {m(b.voteUntil)}</> : "When it opens and closes, and how winners are announced."}</Step>
              <Step title="Try a count first" action={<PracticeButton id={id}>Start a practice run</PracticeButton>}>Fills a private copy with 1,200 invented voters, some of them bought. You see what gets caught, what does not, and what readers can check.</Step>
              <Step title="Sell entries and sponsors" href={at("/selling")} go="Set your prices">Optional. Businesses can buy a bigger entry from you. Their votes do not change.</Step>
            </ol>
          </section>
          <div className="grid justify-items-start gap-3">
            {left.length ? <Notice title="Still missing"><ul className="list-disc pl-5">{left.map((x) => <li key={x}>{x}</li>)}</ul></Notice> : <PublishButton id={id} first={first} />}
          </div>
          <div className="border-t border-line pt-5"><ConfirmButton look="quiet" size="sm" title="Delete this draft?" text="Its categories, names and rules go. This cannot be undone." confirm="Delete the draft" action={deleteDraftAction.bind(null, id)}>Delete the draft</ConfirmButton></div>
        </>
      )}
      {phase === "soon" && <Head title={first}><p>The page is public and says when it opens. You can still change categories, names and dates.</p><p className="flex flex-wrap gap-3"><LinkButton href={at("/share")}>Tell readers and businesses</LinkButton></p></Head>}
      {phase === "nominate" && (
        <Head title={`${many(nominating.voters.counted + nominating.voters.held + nominating.voters.aside, "reader")} nominated so far`}>
          <p>Nominations close on {m(b.nominateUntil)}. You can approve and merge names as they come in. Readers see a new name only after you approve it.</p>
          <p className="flex flex-wrap gap-3"><LinkButton href={at("/names")}>Look at the names</LinkButton><LinkButton look="plain" href={at("/share")}>Share</LinkButton></p>
        </Head>
      )}
      {phase === "tidy" && (b.namesReadyAt ? (
        <Head title={`Voting opens on ${m(b.voteFrom)}`}><p>The list of names is final. Nothing else to do.</p><p><LinkButton look="plain" href={at("/share")}>Share</LinkButton></p></Head>
      ) : (
        <Head title="Check the names"><p>Nominations have closed. Merge what is the same, take the most nominated names, and say when the list is final. {b.voteFrom! < new Date() ? "Voting was planned to start already and waits for you." : `Voting is planned for ${m(b.voteFrom)}.`}</p><p><LinkButton href={at("/names")}>Check the names</LinkButton></p></Head>
      ))}
      {phase === "vote" && (
        <Head title={`Voting is open until ${m(b.voteUntil)}`}>
          <p>Who is ahead stays sealed until the count is finished. No screen shows it, not even ours. That is what lets you say the result was not touched.</p>
          <p className="flex flex-wrap gap-3"><LinkButton href={at("/share")}>Get more votes</LinkButton>{numbers.voters.held > 0 && <LinkButton look="plain" href={at("/voters")}>Look at {many(numbers.voters.held, "held voter")}</LinkButton>}</p>
          <ExtendVoting id={id} until={toLocal(b.voteUntil!, p.timezone)} zone={p.timezone} />
        </Head>
      )}
      {phase === "settle" && <Head title="Voting has closed. Now the count"><p>Look at what the checks held back, then finish the count. The standings appear after that.</p><p><LinkButton href={at("/count")}>Go to the count</LinkButton></p></Head>}
      {phase === "counted" && <Head title="The count is finished"><p>You can see the winners now. Readers see them when you publish.</p><p><LinkButton href={at("/count")}>See the winners</LinkButton></p></Head>}
      {phase === "winners" && (
        <Head title="The winners are public">
          <p>Every winner with a page got a mail with a badge and a poster. The count page stays online, so anybody can still check it.</p>
          <div className="flex flex-wrap items-start gap-3"><LinkButton href={at("/count")}>Winners and lists</LinkButton>{b.kind === "ballot" && <RunAgain id={id} year={b.year + 1} />}</div>
        </Head>
      )}
      {["vote", "settle", "counted", "winners"].includes(phase) && (
        <section className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
          <Split {...numbers.voters} final={phase === "counted" || phase === "winners"} />
          <Days days={traffic.days} />
        </section>
      )}
      {phase !== "draft" && (
        <section>
          <h2 className="text-lg">From opening the page to a vote</h2>
          <p className="mb-2 text-sm text-muted">Each number counts how often it happened. Somebody who comes back to change a choice is in it twice.</p>
          <dl className="grid grid-cols-2 gap-x-8 border-t-[3px] border-ink sm:grid-cols-4">
            {([["ballot_viewed", "Page opened"], ["picks_started", "Started to choose"], ["code_sent", "Code sent"], ["vote_confirmed", "Confirmed or changed"]] as const).map(([k, name]) => <div key={k} className="border-b border-line py-3"><dt className="text-sm text-muted">{name}</dt><dd className="font-head text-2xl font-bold tabular-nums">{num(traffic.views[k] ?? 0)}</dd></div>)}
          </dl>
        </section>
      )}
    </>
  );
}
