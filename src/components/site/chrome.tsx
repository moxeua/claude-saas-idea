import Link from "next/link";
import { currentUser } from "@/server/session";
import { LinkButton, Logo } from "../ui";
import { MobileMenu } from "./mobile-menu";
import { PageSeen } from "./page-seen";

const NAV = [
  ["/backtest", "Test a past delivery"],
  ["/check", "Free checker"],
  ["/pricing", "Pricing"],
  ["/guides", "Guides"],
] as const;

export async function SiteHeader() {
  const user = await currentUser();
  return (
    <header className="border-b border-line bg-sheet no-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2.5 sm:px-6">
        <Link href="/" className="mr-auto py-1.5" aria-label="Passmuster, home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden gap-1 md:flex">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-10 items-center rounded px-3 hover:bg-desk">
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          {user ? (
            <LinkButton href="/app" size="sm">
              Open app
            </LinkButton>
          ) : (
            <>
              <Link href="/login" className="hidden min-h-10 items-center rounded px-3 font-semibold hover:bg-desk md:inline-flex">
                Sign in
              </Link>
              <LinkButton href="/signup" size="sm">
                Start free
              </LinkButton>
            </>
          )}
          <MobileMenu links={user ? NAV : [...NAV, ["/login", "Sign in"]]} />
        </div>
      </div>
    </header>
  );
}

const FOOTER: [string, [string, string][]][] = [
  ["Free tools", [["/backtest", "Test a past delivery"], ["/check", "Check a lead file"], ["/tools/job-title-level", "Job title levels"]]],
  ["Product", [["/pricing", "Pricing"], ["/compare", "Compare"], ["/docs/api", "API"], ["/security", "Security"]]],
  ["Guides", [["/guides/lead-rejection-reasons", "Why clients refuse leads"], ["/guides/lead-replacement-terms", "Replacement terms compared"], ["/guides/campaign-spec-template", "Campaign spec template"], ["/guides/check-leads-before-delivery", "Check a file by hand"]]],
  ["Company", [["/support", "Support"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/dpa", "Data processing"]]],
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-sheet no-print">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[16rem_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-60 text-sm text-muted">Checks B2B leads against the client&apos;s spec before they are delivered.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOTER.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <p className="font-semibold">{title}</p>
              <ul className="mt-2 text-sm">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="inline-block py-1.5 text-muted hover:text-ink hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <PageSeen />
    </footer>
  );
}
