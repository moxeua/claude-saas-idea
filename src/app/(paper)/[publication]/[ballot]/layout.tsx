import Link from "next/link";
import { PaperFrame } from "@/components/ballot/frame";
import { Logo } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { phaseNow } from "@/server/services/public";
import { shownAt } from "@/server/visit";

type P = { params: Promise<{ publication: string; ballot: string }> };

export default async function BallotLayout({ children, params }: { children: React.ReactNode } & P) {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind === "page") return <PaperFrame b={s.b} preview={s.preview} phase={phaseNow(s.b.ballot)}>{children}</PaperFrame>;
  return (
    <main id="main" className="mx-auto grid min-h-dvh max-w-lg content-center gap-6 px-4 py-12">
      <Link href="/" aria-label="Fairest, home" className="w-fit"><Logo /></Link>
      <div className="sheet p-6 sm:p-8">
        <h1 className="text-2xl">{s.kind === "gone" ? "Removed by the publisher" : "This ballot is offline"}</h1>
        <p className="mt-2 text-muted">{s.kind === "gone" ? `The publisher closed the account on ${longDate(s.at)}. The ballot, its votes and its record were deleted with it.` : `We took this ballot of ${s.paper} offline. If you voted here and have a question, write to support.`}</p>
      </div>
    </main>
  );
}
