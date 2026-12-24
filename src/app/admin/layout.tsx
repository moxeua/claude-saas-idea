import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 px-4 py-2 sm:px-6">
          <Link href="/admin" aria-label="Admin, start">
            <Logo />
          </Link>
          <nav aria-label="Admin" className="flex flex-wrap gap-1">
            {[
              ["/admin", "Funnel"],
              ["/admin/workspaces", "Workspaces"],
              ["/admin/support", "Support"],
              ["/admin/system", "Money and mail"],
              ["/app", "Back to the app"],
            ].map(([href, label]) => (
              <Link key={href} href={href!} className="inline-flex min-h-11 items-center rounded px-3 hover:bg-field">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-7 px-4 pt-7 pb-24 sm:px-6">
        {children}
      </main>
    </>
  );
}
