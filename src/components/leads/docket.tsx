import Link from "next/link";
import type { ReactNode } from "react";
import type { Verdict } from "@/engine/types";
import { cx } from "../ui";

export const VERDICT_LABEL: Record<Verdict, string> = { pass: "Passes", check: "Needs a look", fail: "Fails" };
const COPY: Record<Verdict, { on: string; off: string; panel: string }> = {
  pass: { on: "bg-white border-ink", off: "bg-white border-line hover:border-edge", panel: "bg-white" },
  check: { on: "bg-canary border-ink", off: "bg-canary border-canary hover:border-canary-ink", panel: "bg-canary-wash" },
  fail: { on: "bg-pink border-ink", off: "bg-pink border-pink hover:border-pink-ink", panel: "bg-pink-wash" },
};
const ORDER: Verdict[] = ["pass", "check", "fail"];

interface Props {
  counts: Record<Verdict, number>;
  open: Verdict;
  /** Give either a link for each copy or a function. */
  href?: (v: Verdict) => string;
  onOpen?: (v: Verdict) => void;
  children: ReactNode;
  label: string;
}

/** A docket with three coloured copies. The open one lies in front and shows its leads. */
export function Docket({ counts, open, href, onOpen, children, label }: Props) {
  return (
    <div>
      <nav aria-label={label} className="flex items-end gap-1.5 sm:gap-2">
        {ORDER.map((v) => {
          const active = v === open;
          const className = cx("relative block flex-1 border border-b-0 px-3 text-left transition-[padding,border-color] duration-150 sm:flex-none sm:min-w-44 sm:px-4", active ? "z-10 -mb-px pt-3 pb-4" : "pt-2.5 pb-2", active ? COPY[v].on : COPY[v].off);
          const body = (
            <>
              <span className="block font-head text-2xl font-bold tabular-nums sm:text-3xl">{counts[v].toLocaleString("en-US")}</span>
              <span className="block text-sm leading-tight font-semibold">{VERDICT_LABEL[v]}</span>
            </>
          );
          return href ? (
            <Link key={v} href={href(v)} scroll={false} aria-current={active ? "true" : undefined} className={className}>
              {body}
            </Link>
          ) : (
            <button key={v} type="button" onClick={() => onOpen?.(v)} aria-pressed={active} className={className}>
              {body}
            </button>
          );
        })}
      </nav>
      <div className={cx("border border-ink shadow-sheet", COPY[open].panel)}>{children}</div>
    </div>
  );
}
