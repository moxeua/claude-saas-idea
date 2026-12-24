import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = { title: "Owner’s desk", robots: { index: false, follow: false } };
const PAGES = [["/admin", "Funnel"], ["/admin/ready", "Ballots for papers"], ["/admin/publishers", "Publishers"], ["/admin/ballots", "Ballots and reports"], ["/admin/support", "Support"], ["/admin/system", "Money and mail"], ["/app", "Back to the app"]] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="on-ink bg-ink text-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 px-4 py-2 sm:px-6">
          <Link href="/admin" aria-label="Fairest, owner’s desk"><Logo /></Link>
          <nav aria-label="Owner’s desk" className="flex flex-wrap gap-x-5">{PAGES.map(([href, label]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{label}</Link>)}</nav>
        </div>
      </header>
      <main id="main" className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 pt-8 pb-24 sm:px-6">{children}</main>
    </>
  );
}
