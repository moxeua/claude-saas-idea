"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../ui";

const TABS = [["/sample", "Vote"], ["/sample/winners", "Winners"], ["/sample/count", "How it was counted"], ["/sample/bad-year", "A bad year"]] as const;
export function SampleTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Pages of the sample" className="flex flex-wrap gap-x-1 text-sm font-semibold">
      {TABS.map(([href, name]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cx("inline-flex min-h-10 items-center rounded px-3", path === href ? "bg-ink text-paper" : "underline underline-offset-4 hover:bg-paper")}>{name}</Link>)}
    </nav>
  );
}
