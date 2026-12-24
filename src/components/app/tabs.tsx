"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { cx } from "../ui";

/** Shops and orders are all that somebody with the role "seller" sees. */
export function MainNav({ seller, waiting }: { seller: boolean; waiting: number }) {
  const path = usePathname();
  const tabs = [
    ...(seller ? [] : [{ href: "/app", label: "Ballots", on: path === "/app" || /^\/app\/(ballots|polls|start)/.test(path) }]),
    { href: "/app/shops", label: "Businesses", on: path.startsWith("/app/shops"), n: waiting },
    { href: "/app/settings", label: "Settings", on: path.startsWith("/app/settings") },
  ];
  return (
    <nav aria-label="Main" className="order-3 -mx-1 flex w-full gap-1 sm:order-none sm:mx-0 sm:w-auto">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined} className={cx("inline-flex min-h-11 items-center gap-2 border-b-3 px-3 font-semibold", t.on ? "border-gold" : "border-transparent text-field-deep hover:text-paper")}>
          {t.label}
          {Boolean(t.n) && <span className="rounded-full bg-gold px-2 text-xs font-bold text-ink tabular-nums" aria-label={`${t.n} waiting`}>{t.n}</span>}
        </Link>
      ))}
    </nav>
  );
}

function Row({ label, tabs, path }: { label: string; tabs: { href: string; label: string; n?: number }[]; path: string }) {
  const row = useRef<HTMLElement>(null);
  // On a phone the row scrolls. The page one is on must be in sight.
  useEffect(() => {
    const here = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (here) row.current!.scrollLeft = here.offsetLeft - row.current!.offsetLeft - 48;
  }, [path]);
  return (
    <nav ref={row} aria-label={label} className="flex gap-x-1 overflow-x-auto border-b border-line [scrollbar-width:thin]">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined} className={cx("-mb-px inline-flex min-h-11 items-center gap-2 border-b-3 px-3 whitespace-nowrap", path === t.href ? "border-blue font-semibold" : "border-transparent text-muted hover:border-line hover:text-ink")}>
          {t.label}
          {Boolean(t.n) && <span className="rounded-full bg-gold px-2 text-xs font-bold text-ink tabular-nums" aria-label={`${t.n} waiting`}>{t.n}</span>}
        </Link>
      ))}
    </nav>
  );
}
export function BallotNav({ id, poll, seller, practice, names, voters }: { id: string; poll: boolean; seller: boolean; practice: boolean; names: number; voters: number }) {
  const at = (p: string) => `/app/ballots/${id}${p}`;
  const tabs = seller
    ? [{ href: at("/calls"), label: "Call list" }, { href: at("/selling"), label: "Selling" }]
    : [
        { href: at(""), label: "Overview" },
        ...(poll || practice ? [] : [{ href: at("/categories"), label: "Categories" }]),
        ...(poll || practice ? [] : [{ href: at("/names"), label: "Nominees", n: names }, { href: at("/rules"), label: "Rules and dates" }]),
        { href: at("/voters"), label: "Voters", n: voters },
        ...(poll ? [] : [{ href: at("/count"), label: "Count and winners" }]),
        ...(poll || practice ? [] : [{ href: at("/selling"), label: "Selling" }, { href: at("/calls"), label: "Call list" }]),
        ...(practice ? [] : [{ href: at("/share"), label: "Share" }]),
      ];
  return <Row label="Ballot" tabs={tabs} path={usePathname()} />;
}

const SETTINGS = [
  ["/app/settings", "Papers"],
  ["/app/settings/people", "People"],
  ["/app/settings/billing", "Plan and payment"],
  ["/app/settings/data", "Data"],
  ["/app/settings/account", "You"],
] as const;
export const SettingsNav = () => <Row label="Settings" tabs={SETTINGS.map(([href, label]) => ({ href, label }))} path={usePathname()} />;
