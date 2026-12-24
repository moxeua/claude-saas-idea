import type { CountResult } from "@/server/services/result";
import type { PublicBallot } from "@/server/services/public";
import { many } from "@/lib/words";
import { pathOf, SponsorLine } from "./frame";
import { cx } from "../ui";

export const PLACE = { 1: "First", 2: "Second", 3: "Third" } as const;
const RIBBON = { 1: "bg-blue text-paper", 2: "bg-red text-paper", 3: "bg-gold text-ink" } as const;

/** Blue for first, red for second, gold for third, as at a county fair. The words stand on the ribbons too. */
export function WinnerList({ b, result, links = true }: { b: Pick<PublicBallot, "ballot" | "publication" | "groups">; result: CountResult; links?: boolean }) {
  const of = new Map(result.categories.map((c) => [c.id, c]));
  return (
    <>
      {b.groups.map((g) => (
        <section key={g.id} className="mt-12">
          {b.ballot.kind === "ballot" && <h2 className="mb-6 border-b-[3px] border-ink pb-1.5 text-2xl">{g.name}</h2>}
          <div className={cx("grid gap-x-10 gap-y-9", b.ballot.kind === "ballot" && "md:grid-cols-2")}>
            {g.categories.map((c) => {
              const r = of.get(c.id);
              const ties = (place: number) => (r?.winners.filter((w) => w.place === place).length ?? 0) > 1;
              return (
                <section key={c.id} id={`c-${c.id}`} className="scroll-mt-6">
                  <h3 className={b.ballot.kind === "poll" ? "sr-only" : "text-lg"}>{c.name}</h3>
                  {c.sponsor && <SponsorLine s={c.sponsor} by="Presented by" />}
                  {r?.winners.length ? (
                    <ol className="mt-2 border-t border-line">
                      {r.winners.map((w) => {
                        const n = c.nominees.find((x) => x.id === w.nomineeId);
                        return (
                          <li key={w.nomineeId} className="flex items-center gap-4 border-b border-line py-2.5">
                            <span className={cx("tail w-22 shrink-0 py-1 pl-2.5 text-xs font-bold", RIBBON[w.place])}>{PLACE[w.place]}</span>
                            <span className="min-w-0 flex-1">
                              {links && n ? <a className="font-semibold underline-offset-4 hover:underline" href={`${pathOf(b)}/n/${w.nomineeId}`}>{w.name}</a> : <b className="font-semibold">{w.name}</b>}
                              {n?.paid && <span className="ml-2 rounded bg-gold-wash px-1.5 py-0.5 text-xs font-semibold text-gold-ink">Paid</span>}
                              {ties(w.place) && <span className="ml-2 text-sm text-muted">shared place</span>}
                            </span>
                            {w.votes >= 0 && <span className="shrink-0 text-sm tabular-nums text-muted">{many(w.votes, "vote")}{w.paper > 0 && ` + ${w.paper} on paper`}</span>}
                          </li>
                        );
                      })}
                    </ol>
                  ) : <p className="mt-2 border-t border-line pt-2 text-muted">Nobody got a counted vote here.</p>}
                </section>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
