import type { Ledger } from "@/lib/ledger";
import { cx } from "../ui";

/** Where the ordered leads stand. The text below carries every number, so colour is never the only signal. */
export function LedgerBar({ ledger, slim }: { ledger: Ledger; slim?: boolean }) {
  const parts = [
    { key: "accepted", label: "Accepted", n: ledger.accepted, look: "bg-green-ink" },
    { key: "waiting", label: "With the client", n: ledger.waiting, look: "bg-action" },
    { key: "undecided", label: "Refused, not agreed", n: ledger.open + ledger.disputed, look: "bg-[#d9b400]" },
    { key: "agreed", label: "Refused, agreed", n: ledger.agreed, look: "bg-pink-ink" },
  ].filter((p) => p.n > 0);
  const whole = Math.max(ledger.booked + ledger.agreed, ledger.delivered, 1);
  return (
    <div>
      <div className={cx("flex w-full gap-0.5 overflow-hidden bg-desk-deep", slim ? "h-2" : "h-5")} aria-hidden="true">
        {parts.map((p) => (
          <div key={p.key} className={p.look} style={{ width: `${(p.n / whole) * 100}%` }} />
        ))}
      </div>
      {!slim && (
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
          {parts.map((p) => (
            <li key={p.key} className="flex items-center gap-2">
              <span className={cx("size-3", p.look)} aria-hidden="true" />
              {p.label} <b className="tabular-nums">{p.n.toLocaleString("en-US")}</b>
            </li>
          ))}
          {ledger.toDeliver > 0 && (
            <li className="flex items-center gap-2">
              <span className="size-3 bg-desk-deep" aria-hidden="true" />
              Still to deliver <b className="tabular-nums">{ledger.toDeliver.toLocaleString("en-US")}</b>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
