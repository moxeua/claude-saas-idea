import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClaimForm, OutLink, ReportForm } from "@/components/ballot/entry-forms";
import { pathOf } from "@/components/ballot/frame";
import { Share } from "@/components/ballot/receipt";
import { PLACE } from "@/components/ballot/winners";
import { LinkButton, Tag } from "@/components/ui";
import { env } from "@/server/env";
import { countUp, isClaimed, namesakes, phaseNow, type PublicBallot } from "@/server/services/public";
import { pageAt, shownAt } from "@/server/visit";

type P = { params: Promise<{ publication: string; ballot: string; nominee: string }> };
function entryOf(b: PublicBallot, id: string) {
  for (const g of b.groups) for (const c of g.categories) { const n = c.nominees.find((x) => x.id === id); if (n) return { n, c }; }
  return null;
}
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { publication, ballot, nominee } = await params;
  const s = await shownAt(publication, ballot);
  const e = s.kind === "page" ? entryOf(s.b, nominee) : null;
  if (s.kind !== "page" || !e) return { title: "Entry", robots: { index: false } };
  const { b } = s;
  return { title: { absolute: `${e.n.name}, nominated for ${e.c.name} | ${b.ballot.title}` }, description: e.n.about || `${e.n.name} is nominated for ${e.c.name} in ${b.ballot.title} by ${b.publication.name}.`, alternates: { canonical: `${pathOf(b)}/n/${nominee}` }, robots: s.preview ? { index: false } : undefined, openGraph: { siteName: b.publication.name, images: [{ url: `/api/picture${pathOf(b)}?n=${nominee}`, width: 1200, height: 630, alt: e.n.name }] } };
}

export default async function EntryPage({ params }: P) {
  const { publication, ballot, nominee } = await params;
  const { b, preview } = await pageAt(publication, ballot);
  const e = entryOf(b, nominee);
  if (!e) notFound();
  if (!preview) await countUp(b.ballot, b.publication.timezone, "nominee_viewed", nominee);
  const phase = phaseNow(b.ballot);
  const base = pathOf(b);
  const [all, claimed] = [await namesakes(b.ballot, e.n.key), await isClaimed(b.ballot, nominee)];
  const won = phase === "winners" ? new Map(b.ballot.result?.categories.flatMap((c) => c.winners.map((w) => [w.nomineeId, w.place] as const))) : new Map<string, 1 | 2 | 3>();
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
      <p className="text-muted"><Link className="link" href={base}>{b.ballot.title}</Link></p>
      <h1 className="mt-3 text-3xl sm:text-4xl">{e.n.name}{e.n.paid && <Tag tone="gold" className="ml-3 align-middle font-sans">Paid</Tag>}</h1>
      <ul className="mt-6 border-t-[3px] border-ink">
        {all.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line py-3">
            <span className="font-semibold">{x.category}{won.has(x.id) && <span className="ml-3 font-normal">{PLACE[won.get(x.id)!]} place</span>}</span>
            {phase === "vote" && <LinkButton look="own" href={`${base}#c-${x.categoryId}`}>Vote in this category</LinkButton>}
          </li>
        ))}
      </ul>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {e.n.imageId && <img src={`/api/image/${e.n.imageId}`} alt={`Picture from ${e.n.name}`} className="mt-8 max-h-96 w-full object-cover" />}
      {e.n.about && <p className="mt-6 max-w-prose text-lg whitespace-pre-line">{e.n.about}</p>}
      {e.n.link && <p className="mt-4"><OutLink where={[publication, ballot]} nominee={nominee} href={e.n.link} /></p>}
      <div className="mt-8 flex flex-wrap gap-3">
        <Share url={`${env().APP_URL}${base}/n/${nominee}`} title={`${e.n.name}, ${b.ballot.title}`} label="Share this page" />
        {phase !== "vote" && <LinkButton look="plain" href={phase === "winners" ? `${base}/winners` : base}>{phase === "winners" ? "All winners" : "To the ballot"}</LinkButton>}
      </div>
      {!preview && b.ballot.kind === "ballot" && (
        <div className="mt-16 grid gap-3">
          <details className="plain">
            <summary className="min-h-12 px-5 py-3 font-semibold">Is this your business?</summary>
            <div className="border-t border-line p-5">{claimed ? <p className="max-w-prose">Somebody has already asked for this page, and {b.publication.name} knows who. The link to it is in the mail they got. If that was not you, tell us below with &ldquo;Something is wrong with this entry&rdquo;.</p> : <ClaimForm where={[publication, ballot]} nominee={nominee} paper={b.publication.name} />}</div>
          </details>
          <details className="plain">
            <summary className="min-h-12 px-5 py-3 font-semibold">Something wrong, or don’t want to be listed?</summary>
            <div className="border-t border-line p-5"><ReportForm where={[publication, ballot]} nominee={nominee} paper={b.publication.name} /></div>
          </details>
        </div>
      )}
    </div>
  );
}
