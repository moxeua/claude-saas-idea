import { shortDate } from "@/lib/dates";
import { many, num } from "@/lib/words";

const DAY = 86_400_000;
/** Confirmed voters per day. One colour, one scale, the highest day carries its number. */
export function Days({ days }: { days: { day: string; voters: number }[] }) {
  if (!days.length) return null;
  const [first, last] = [Date.parse(days[0]!.day), Date.parse(days.at(-1)!.day)];
  const by = new Map(days.map((d) => [d.day, d.voters]));
  const all = Array.from({ length: Math.min(91, (last - first) / DAY + 1) }, (_, i) => new Date(first + i * DAY).toISOString().slice(0, 10)).map((day) => ({ day, n: by.get(day) ?? 0 }));
  const top = Math.max(...all.map((d) => d.n));
  return (
    <figure>
      <figcaption className="mb-6 font-semibold">Confirmed voters per day</figcaption>
      <div style={{ maxWidth: `${Math.max(7, all.length) * 1.625}rem` }} aria-hidden="true">
      <div className="flex h-36 items-end gap-0.5 border-b border-edge">
        {all.map((d) => (
          <div key={d.day} className="group relative flex h-full max-w-6 min-w-0 flex-1 items-end">
            <div className="w-full rounded-t-[4px] bg-blue group-hover:bg-blue-deep" style={{ height: d.n ? `${Math.max(2, (d.n / top) * 100)}%` : 0 }} />
            {d.n === top && <span className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold" style={{ bottom: "calc(100% + 2px)" }}>{num(d.n)}</span>}
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded bg-ink px-2 py-1 text-xs whitespace-nowrap text-paper group-hover:block">{shortDate(d.day)}: {many(d.n, "voter")}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-xs text-muted"><span>{shortDate(all[0]!.day)}</span>{all.length > 1 && <span>{shortDate(all.at(-1)!.day)}</span>}</p>
      </div>
      <details className="mt-2 text-sm">
        <summary className="link w-fit">As a table</summary>
        <table className="mt-2"><thead><tr><th className="cell py-1 pl-0">Day</th><th className="cell py-1">Voters</th></tr></thead><tbody>{all.map((d) => <tr key={d.day}><td className="cell py-1 pl-0">{shortDate(d.day)}</td><td className="cell py-1 text-right">{num(d.n)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
