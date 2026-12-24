import { num } from "@/lib/words";
import { Rosette } from "../rosette";

/** Where the voters stand, as a rosette with its numbers next to it. */
export function Split({ counted, held, aside, final, className }: { counted: number; held: number; aside: number; final?: boolean; className?: string }) {
  const all = counted + held + aside;
  const rows = [
    ["bg-blue", "Counted", counted, ""],
    ["bg-gold", "Held", held, final ? "not in the result" : "waiting for you"],
    ["striped", "Set aside", aside, "not in the result"],
  ] as const;
  return (
    <div className={className ?? "grid max-w-md grid-cols-[8rem_minmax(0,1fr)] items-center gap-6 sm:grid-cols-[10rem_minmax(0,1fr)]"}>
      <Rosette parts={[{ tone: "blue", n: counted }, { tone: "gold", n: held }, { tone: "red", n: aside }]} pleats={48}>
        <text x="50" y="51" textAnchor="middle" className="fill-ink font-head font-extrabold" fontSize={all >= 100_000 ? 10 : 13}>{num(all)}</text>
        <text x="50" y="60" textAnchor="middle" className="fill-muted" fontSize="6">{all === 1 ? "voter" : "voters"}</text>
      </Rosette>
      <dl>
        {rows.map(([swatch, name, n, says]) => (
          <div key={name} className="flex items-baseline gap-2.5 border-b border-line py-1.5 last:border-0">
            <span className={`size-3 shrink-0 self-center ${swatch}`} aria-hidden="true" />
            <dt>{name}{says && n > 0 && <span className="block text-xs text-muted">{says}</span>}</dt>
            <dd className="ml-auto font-semibold tabular-nums">{num(n)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
