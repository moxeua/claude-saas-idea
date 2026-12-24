import type { Metadata } from "next";
import Link from "next/link";
import { CallList } from "@/components/desk/calls";
import { DownloadLink, Empty, LinkButton } from "@/components/ui";
import { CALL_STATES, type CallState } from "@/lib/calls";
import { money } from "@/lib/plans";
import { num } from "@/lib/words";
import { anyBallot } from "@/server/desk";
import { CALLS_SHOWN, listCalls } from "@/server/services/calls";

export const metadata: Metadata = { title: "Call list" };

export default async function CallsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; state?: string; page?: string }> }) {
  const { id } = await params;
  const s = await searchParams;
  const { c, ballot: b } = await anyBallot(id);
  const state = s.state && Object.hasOwn(CALL_STATES, s.state) ? (s.state as CallState) : "all";
  const page = Math.min(2_000, Math.max(0, Math.floor(Number(s.page)) || 0));
  const q = String(s.q ?? "").slice(0, 80);
  const { rows, total, everyone } = await listCalls(c.workspace.id, b, { q, state, page });
  if (!everyone) return <Empty title="The list fills when names are approved" action={c.role !== "seller" && <LinkButton href={`/app/ballots/${id}/names`}>Nominees</LinkButton>}>Every business on the ballot then stands here once, with its categories and a place for a phone number and a note.</Empty>;
  const at = (over: Record<string, string>) => `/app/ballots/${id}/calls?${new URLSearchParams({ ...(q && { q }), ...(state !== "all" && { state }), ...over })}`;
  const pages = Math.ceil(total / CALLS_SHOWN);
  return (
    <>
      <section>
        <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-3">
          <div>
            <h2 className="text-xl">Whom to call</h2>
            <p className="mt-1 max-w-prose text-muted">{num(everyone)} businesses are on the ballot. Those who asked for their page come first: they care already. How anybody is doing stays sealed, for you as well{b.winnersAt ? ", until the winners were public. Now you see what they won" : ""}.</p>
          </div>
          <span className="flex flex-wrap gap-2"><LinkButton size="sm" look="plain" href={`/app/price-list/${id}`}>Price list and what to say</LinkButton><DownloadLink href={`/app/export/${id}/calls`}>Spreadsheet</DownloadLink></span>
        </div>
        <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
          <label className="grid gap-1 text-sm font-semibold">Search<input name="q" type="search" defaultValue={q} className="field min-h-10 w-60 font-normal" placeholder="Name, category, phone or note" /></label>
          <label className="grid gap-1 text-sm font-semibold">State<select name="state" defaultValue={state} className="field min-h-10 w-auto font-normal"><option value="all">All</option>{Object.entries(CALL_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button className="inline-flex min-h-10 items-center rounded border border-ink px-4 text-sm font-semibold hover:bg-ink hover:text-paper">Show</button>
        </form>
      </section>
      {rows.length ? <CallList id={id} key={`${q}${state}${page}`} rows={rows.map((r) => ({ ...r, bought: r.bought ? money(r.bought, r.currency ?? "USD") : null }))} /> : <p className="border-t border-line py-4 text-muted">Nobody matches. <Link className="link" href={`/app/ballots/${id}/calls`}>Show everybody</Link></p>}
      {pages > 1 && <nav aria-label="Pages of the list" className="flex items-center gap-4">{page > 0 && <Link className="link" href={at({ page: String(page - 1) })}>Before</Link>}<span className="text-sm text-muted">Page {page + 1} of {pages}</span>{page + 1 < pages && <Link className="link" href={at({ page: String(page + 1) })}>Next</Link>}</nav>}
    </>
  );
}
