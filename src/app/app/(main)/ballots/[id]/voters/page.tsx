import type { Metadata } from "next";
import Link from "next/link";
import { Split } from "@/components/desk/split";
import { Voters } from "@/components/desk/voters";
import { cx, Empty, LinkButton, Notice } from "@/components/ui";
import { INVENTED } from "@/integrity/invent";
import { countryName, REGIONS } from "@/lib/countries";
import { moment } from "@/lib/dates";
import { num } from "@/lib/words";
import { staffBallot } from "@/server/desk";
import { listVoters, progress } from "@/server/services/count";

export const metadata: Metadata = { title: "Voters" };
const SHOW = [["check", "Held, waiting for you"], ["aside", "Set aside"], ["decided", "Decided by you"], ["counted", "Counted"], ["all", "Everybody"]] as const;
type Show = (typeof SHOW)[number][0];

export default async function VotersPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ show?: string; page?: string }> }) {
  const { id } = await params;
  const { actor, ballot: b, publication: p, phase } = await staffBallot(id);
  const q = await searchParams;
  const n = await progress(actor.workspaceId, id);
  const all = n.voters.counted + n.voters.held + n.voters.aside;
  const show: Show = SHOW.find(([k]) => k === q.show)?.[0] ?? (n.voters.held ? "check" : n.voters.aside ? "aside" : "all");
  const page = Math.max(0, Math.min(10_000, Number.parseInt(q.page ?? "0", 10) || 0));
  const { rows, total } = await listVoters(actor, id, { show, page });
  const open = phase === "vote" || phase === "settle";
  const at = (x: string) => `/app/ballots/${id}/voters?${x}`;
  if (!all) return <Empty title="No voters yet" action={<LinkButton href={`/app/ballots/${id}/share`} look="plain">Share the ballot</LinkButton>}>Everybody who confirms a vote shows up here, with the reasons if something looked odd. Never with their choices.</Empty>;
  return (
    <>
      <div className="grid items-center gap-x-14 gap-y-6 md:grid-cols-2">
        <Split {...n.voters} final={phase === "counted" || phase === "winners"} />
        <div className="max-w-prose text-muted">
          <p>You see how somebody voted, not for whom. That protects you: nobody can say you looked at the names first.</p>
          <p className="mt-2">Every decision goes on the public record as a number with its reason.</p>
        </div>
      </div>
      {!open && <Notice>{phase === "counted" || phase === "winners" ? "The count is finished, so voters cannot be changed any more." : "Decisions are possible once voting is open."}</Notice>}
      <div>
        <nav aria-label="Which voters" className="mb-4 flex flex-wrap gap-2">{SHOW.map(([k, label]) => <Link key={k} href={at(`show=${k}`)} aria-current={show === k ? "page" : undefined} className={cx("inline-flex min-h-9 items-center rounded border px-3 text-sm font-semibold", show === k ? "border-blue bg-blue text-paper" : "border-edge hover:border-ink")}>{label}</Link>)}</nav>
        {rows.length ? <Voters key={`${show}${page}`} id={id} open={open} held={show === "check" ? n.voters.held : 0} truth={b.practiceOf ? INVENTED : undefined} rows={rows.map((r) => ({ ...r, at: moment(r.at, p.timezone), place: [r.region ? (REGIONS[r.country ?? ""]?.find((x) => x.code === r.region)?.name ?? r.region) : null, r.country && r.country !== p.country ? countryName(r.country) : null].filter(Boolean).join(", ") }))} /> : <p className="border-t border-line py-4 text-muted">{show === "check" ? "Nobody is waiting." : "Nobody."}</p>}
        {total > 50 && <p className="mt-4 flex items-center gap-4 text-sm">{page > 0 && <Link className="link" href={at(`show=${show}&page=${page - 1}`)}>Newer</Link>}<span className="text-muted">{num(page * 50 + 1)} to {num(Math.min(total, (page + 1) * 50))} of {num(total)}</span>{(page + 1) * 50 < total && <Link className="link" href={at(`show=${show}&page=${page + 1}`)}>Older</Link>}</p>}
      </div>
    </>
  );
}
