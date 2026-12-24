import { LinkButton, Logo } from "@/components/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto grid min-h-dvh max-w-lg content-center gap-6 px-4 py-12">
      <Link href="/" aria-label="Fairest, home" className="w-fit">
        <Logo />
      </Link>
      <div className="sheet p-6 sm:p-8">
        <h1 className="text-2xl">This page does not exist</h1>
        <p className="mt-2 mb-5 text-muted">The address may be wrong or incomplete. If you followed a link from a newspaper or a business, ask them for the right one.</p>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/">Home page</LinkButton>
          <LinkButton href="/app" look="plain">
            For publishers: your ballots
          </LinkButton>
        </div>
      </div>
    </main>
  );
}
