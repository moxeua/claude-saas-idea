import Link from "next/link";
import { currentUser } from "@/server/session";
import { LinkButton, Logo } from "../ui";
import { MobileMenu } from "./mobile-menu";
import { PageSeen } from "./page-seen";

const NAV = [
  ["/sample", "Sample ballot"],
  ["/how-the-count-works", "The count"],
  ["/sell", "For ad sales"],
  ["/pricing", "Pricing"],
  ["/compare", "Compare"],
  ["/tools", "Free tools"],
] as const;

export async function SiteHeader() {
  const user = await currentUser();
  return (
    <header className="relative border-b border-line bg-paper no-print">
      <div className="mx-auto flex max-w-6xl items-center gap-x-6 px-4 py-2.5 sm:px-6">
        <Link href="/" className="mr-auto py-1.5" aria-label="Fairest, home"><Logo /></Link>
        <nav aria-label="Main" className="hidden gap-1 lg:flex">
          {NAV.map(([href, label]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center rounded px-3 underline-offset-[6px] hover:underline">{label}</Link>)}
        </nav>
        <div className="flex items-center gap-1">
          {user ? <LinkButton href="/app" size="sm">Open your desk</LinkButton> : (
            <>
              <Link href="/login" className="hidden min-h-11 items-center rounded px-3 font-semibold underline-offset-[6px] hover:underline lg:inline-flex">Sign in</Link>
              <LinkButton href="/signup" size="sm">Start free</LinkButton>
            </>
          )}
          <MobileMenu links={user ? NAV : [...NAV, ["/login", "Sign in"]]} />
        </div>
      </div>
    </header>
  );
}

const FOOTER: [string, [string, string][]][] = [
  ["Free tools", [["/tools/check-a-ballot", "Check a ballot you ran"], ["/tools/categories", "Category list"], ["/tools/rules", "Rules writer"], ["/tools/poster", "Vote for us poster"]]],
  ["Product", [["/sample", "Sample ballot"], ["/how-the-count-works", "How the count works"], ["/sell", "For ad sales"], ["/pricing", "Pricing"], ["/compare", "Compare"], ["/security", "Security"]]],
  ["Guides", [["/guides/only-advertisers-win", "“Only advertisers win”"], ["/guides/run-a-readers-choice-vote", "Run a readers’ choice vote"], ["/guides/fake-votes", "Spot fake votes"], ["/guides", "All guides"]]],
  ["Company", [["/about", "Who runs this"], ["/support", "Support"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/dpa", "Data processing"]]],
];

export function SiteFooter() {
  return (
    <footer className="mt-28 bg-ink text-paper on-ink no-print">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[17rem_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-60 text-sm text-[#c3cae0]">Best-of votes for local papers and magazines, with a count that anyone can read.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOTER.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <p className="font-semibold">{title}</p>
              <ul className="mt-2 text-sm">
                {links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-[#c3cae0] underline-offset-4 hover:text-paper hover:underline">{label}</Link></li>)}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <PageSeen />
    </footer>
  );
}
