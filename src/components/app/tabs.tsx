"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../ui";

const TABS = [
  { href: "/app", label: "Campaigns", also: ["/app/campaigns", "/app/files", "/app/deliveries"] },
  { href: "/app/refusals", label: "Refusals", also: [] },
  { href: "/app/clients", label: "Clients", also: [] },
  { href: "/app/lists", label: "Lists", also: [] },
  { href: "/app/settings", label: "Settings", also: [] },
];

/** Index tabs on top of the desk. On phones, Settings is in the menu next to them. */
export function Tabs({ openRefusals }: { openRefusals: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="-mb-px flex gap-1 overflow-x-auto pt-1 [scrollbar-width:none]">
      {TABS.map((t) => {
        const on = t.href === "/app" ? path === "/app" || t.also.some((a) => path.startsWith(a)) : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("min-h-11 items-center gap-2 border border-b-0 px-3 text-sm font-semibold whitespace-nowrap sm:px-5 sm:text-base", t.href === "/app/settings" && !on ? "hidden sm:inline-flex" : "inline-flex", on ? "border-line bg-field" : "border-transparent text-muted hover:bg-field hover:text-ink")}>
            {t.label}
            {t.href === "/app/refusals" && openRefusals > 0 && (
              <span className="rounded-full bg-red-wash px-2 text-xs font-bold text-red-ink tabular-nums" aria-label={`${openRefusals} not answered`}>
                {openRefusals}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

const SETTINGS = [
  ["/app/settings", "Workspace"],
  ["/app/settings/people", "People"],
  ["/app/settings/billing", "Plan and usage"],
  ["/app/settings/refer", "Refer a team"],
  ["/app/settings/api", "API"],
  ["/app/settings/data", "Data and history"],
  ["/app/settings/account", "Your account"],
] as const;
export function SettingsNav() {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="-mx-1 flex gap-1 overflow-x-auto lg:mx-0 lg:grid lg:content-start lg:overflow-visible">
      {SETTINGS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cx("inline-flex min-h-11 items-center rounded px-3 whitespace-nowrap", path === href ? "bg-paper font-semibold" : "text-muted hover:text-ink")}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
