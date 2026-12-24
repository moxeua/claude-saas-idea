import { num } from "@/lib/words";
import { badYear } from "@/site/sample";
import { cx } from "../ui";

const rise = badYear.rises.find((r) => r.outcome === "aside")!;

/** The rise of the sample that turned out to be bought, as the publisher sees it. */
export function SecondLook() {
  const rows = [
    { name: "Voters in the rise", yes: rise.look.yes, asked: rise.look.asked, tone: "bg-red" },
    { name: "Other voters in the category", yes: rise.look.othersYes, asked: rise.look.othersAsked, tone: "bg-blue" },
  ];
  return (
    <figure className="sheet p-5 sm:p-6">
      <figcaption>
        <p className="font-head text-lg font-extrabold">{rise.category}: a sudden rise</p>
        <p className="mt-1 text-sm text-muted">{num(rise.votes)} votes for one name where {num(rise.usual)} {rise.usual === 1 ? "was" : "were"} usual. It decides the first place.</p>
      </figcaption>
      <p className="mt-5 mb-3 font-semibold">&ldquo;Yes, I voted&rdquo;</p>
      <dl className="grid gap-4">
        {rows.map((r) => (
          <div key={r.name}>
            <dt className="flex justify-between gap-4 text-sm"><span>{r.name}</span><span className="tabular-nums">{r.yes} of {r.asked}</span></dt>
            <dd className="mt-1 h-5 bg-field"><span className={cx("block h-full rounded-r-[4px]", r.tone)} style={{ width: `${Math.max(1, (r.yes / r.asked) * 100)}%` }} aria-hidden="true" /></dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 border-t border-line pt-4 text-sm">Far fewer answered than elsewhere, so the editor of our invented paper set the silent ones aside. A business that had only asked its customers would have kept its votes.</p>
    </figure>
  );
}
