import Link from "next/link";
import type { ReactNode } from "react";
import type { Phase } from "@/lib/ballot";
import { ownStyle } from "@/lib/colour";
import { moment } from "@/lib/dates";
import type { PublicBallot } from "@/server/services/public";
import { Mark } from "../rosette";
import { cx } from "../ui";

export const pathOf = (b: Pick<PublicBallot, "ballot" | "publication">) => `/${b.publication.slug}/${b.ballot.slug}`;

/** The page of a paper: its name, its colour, and at the foot who counts. */
export function PaperFrame({ b, preview, phase, children }: { b: PublicBallot; preview: boolean; phase: Phase; children: ReactNode }) {
  const { publication: p, ballot } = b;
  const home = pathOf(b);
  return (
    <div className="flex min-h-dvh flex-col" style={ownStyle(p.color)}>
      {ballot.practiceOf && <p className="striped px-4 py-2 text-center text-sm font-bold"><span className="bg-paper px-2 py-0.5">Practice run. Every voter on this page is invented.</span></p>}
      {preview && !ballot.practiceOf && <p className="bg-gold px-4 py-2 text-center text-sm font-bold">Only you and your colleagues can see this page. It is not public yet.</p>}
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
          <Link href={home} className="mr-auto flex min-h-11 items-center gap-3 font-head text-lg font-extrabold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.logoId ? <img src={`/api/image/${p.logoId}`} alt={p.name} className="max-h-11 max-w-56" /> : p.name}
          </Link>
          <nav aria-label="Ballot" className="flex flex-wrap gap-x-5 text-sm">
            {phase === "winners" && <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={`${home}/winners`}>Winners</Link>}
            <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={`${home}/count`}>How the votes are counted</Link>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-20 border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-6 text-sm sm:px-6">
          <Link href="/?utm_source=ballot" className={cx("inline-flex items-center gap-2", b.free ? "text-base font-semibold" : "text-muted")}>
            <Mark className={b.free ? "h-9 w-auto" : "h-7 w-auto"} />
            <span>Votes counted by <b className="text-ink">Fairest</b></span>
          </Link>
          <span className="ml-auto flex flex-wrap gap-x-5 text-muted">
            {p.website && <a className="py-1 underline underline-offset-4" href={p.website}>{p.name}</a>}
            <Link className="py-1 underline underline-offset-4" href="/privacy#voters">What we store about voters</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

const STEPS: { phase: Phase[]; name: string }[] = [
  { phase: ["soon", "nominate"], name: "Nominate" },
  { phase: ["tidy"], name: "Names checked" },
  { phase: ["vote"], name: "Vote" },
  { phase: ["settle", "counted"], name: "Count" },
  { phase: ["winners"], name: "Winners" },
];
/** The way from the first name to the winners, as one ribbon. */
export function PhaseRibbon({ phase, nominations }: { phase: Phase; nominations: boolean }) {
  const steps = nominations ? STEPS : STEPS.slice(2);
  const here = phase === "soon" && !nominations ? 0 : steps.findIndex((s) => s.phase.includes(phase));
  return (
    <ol className="flex text-xs font-semibold sm:text-sm" aria-label="Where this ballot is">
      {steps.map((s, i) => (
        <li key={s.name} aria-current={i === here ? "step" : undefined} className={cx("tail min-w-0 flex-1 py-1.5 pr-6 pl-4 sm:flex-none sm:pr-7", i === here ? "bg-own text-paper" : i < here ? "bg-ink text-paper" : "bg-field-deep", i !== here && "hidden sm:list-item")}>
          {s.name}
          {i < here && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}

export function datesLine(b: Pick<PublicBallot, "ballot" | "publication">, phase: Phase): string {
  const { ballot: x, publication: p } = b;
  const m = (d: Date | null) => (d ? moment(d, p.timezone) : "a date to be set");
  switch (phase) {
    case "draft": return "Not public yet.";
    case "soon": return x.rules.nominations ? `Nominations open on ${m(x.nominateFrom)}.` : `Voting opens on ${m(x.voteFrom)}.`;
    case "nominate": return `Nominate until ${m(x.nominateUntil)}. Voting opens on ${m(x.voteFrom)}.`;
    case "tidy": return x.voteFrom && x.voteFrom > new Date() ? `Nominations have closed. Voting opens on ${m(x.voteFrom)}.` : "Nominations have closed. Voting opens as soon as the list of names is checked.";
    case "vote": return `Vote until ${m(x.voteUntil)}.`;
    case "settle": case "counted": return "Voting has closed. The winners follow when the count is done.";
    case "winners": return `Voting closed on ${m(x.voteUntil)}.`;
  }
}

export function Title({ b, phase, children }: { b: PublicBallot; phase: Phase; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      {b.ballot.kind === "ballot" && <PhaseRibbon phase={phase} nominations={b.ballot.rules.nominations} />}
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">{b.ballot.title}</h1>
      <p className="mt-3 max-w-prose text-lg">{datesLine(b, phase)}</p>
      {b.ballot.intro && ["soon", "nominate", "tidy", "vote"].includes(phase) && <p className="mt-3 max-w-prose whitespace-pre-line text-muted">{b.ballot.intro}</p>}
      {b.sponsors.length > 0 && (
        <ul className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-line py-3">
          {b.sponsors.map((s, i) => <li key={i}><SponsorLine s={s} by="Presented by" /></li>)}
        </ul>
      )}
      {children}
    </div>
  );
}
export function SponsorLine({ s, by }: { s: { name: string; link: string | null; imageId: string | null }; by: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  const inner = <>{s.imageId && <img src={`/api/image/${s.imageId}`} alt="" className="max-h-10 max-w-32" />}<b>{s.name}</b></>;
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">Paid. {by}</span>
      {s.link ? <a href={s.link} rel="sponsored nofollow noopener" target="_blank" className="inline-flex items-center gap-2 underline underline-offset-4">{inner}</a> : <span className="inline-flex items-center gap-2">{inner}</span>}
    </p>
  );
}
