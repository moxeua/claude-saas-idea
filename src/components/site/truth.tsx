import { num } from "@/lib/words";
import { badYear } from "@/site/sample";
import { Scroll, Tag } from "../ui";

export function TruthTable() {
  return (
    <Scroll label="Who really cheated" className="border-t-[3px] border-ink">
      <table className="w-full min-w-xl text-sm">
        <thead><tr className="border-b border-line text-left"><th className="cell pl-0">Invented voters</th><th className="cell text-right">All</th><th className="cell text-right">Counted</th><th className="cell text-right">Held</th><th className="cell pr-0 text-right">Set aside</th></tr></thead>
        <tbody>
          {badYear.truth.map((t) => (
            <tr key={t.kind} className="border-b border-line">
              <th scope="row" className="cell pl-0 font-normal">{t.label}{t.cheat && <Tag tone="red" className="ml-2">Cheats</Tag>}</th>
              {[t.all, t.counted, t.held, t.aside].map((n, i) => <td key={i} className="cell text-right last:pr-0">{num(n)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  );
}
