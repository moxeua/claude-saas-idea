"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { deleteDraftAction, practiceAction } from "@/app/app/desk-actions";
import { useAction } from "../forms";
import { Button, Spinner, type buttonClass } from "../ui";

export function PracticeButton({ id, children, look = "plain" }: { id: string; children: React.ReactNode; look?: NonNullable<Parameters<typeof buttonClass>[0]>["look"] }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  return (
    <div>
      <Button look={look} disabled={pending} onClick={() => run(() => practiceAction(id), (r) => router.push(`/app/ballots/${r.data.id}/count`))}>{pending && <Spinner />}{pending ? "Inventing 1,200 voters" : children}</Button>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-ink">{error}</p>}
    </div>
  );
}
/** Stands on every page of a practice run, so that nobody takes it for a result. */
export function PracticeBar({ id, original }: { id: string; original: string }) {
  const { pending, run } = useAction();
  return (
    <div className="striped p-1.5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-paper px-4 py-3">
        <p className="min-w-0 flex-1 basis-72"><b>Practice run.</b> The categories are yours. The 1,200 voters are invented, and so are the names: &ldquo;Example A&rdquo; stands where your businesses would, because none of them should be seen next to an invented result. Nobody outside your account can open this.</p>
        <span className="flex flex-wrap items-center gap-4">
          <Link className="link font-semibold" href={`/app/ballots/${original}`}>Back to the real ballot</Link>
          <Button size="sm" look="quiet" disabled={pending} onClick={() => run(() => deleteDraftAction(id))}>Throw it away</Button>
        </span>
      </div>
    </div>
  );
}
