"use client";
import Link from "next/link";
import { useState } from "react";
import { Race, type FormGroup } from "../ballot/vote-form";
import { Rosette } from "../rosette";

/** One real race of the sample ballot, to fill in right on the page. */
export function TryRace({ c }: { c: FormGroup["categories"][number] }) {
  const [value, setValue] = useState("");
  return (
    <div className="sheet p-5 sm:p-6">
      <Race c={c} value={value} onPick={setValue} base={null} />
      <p className="mt-5 flex items-center gap-4 border-t-[3px] border-ink pt-4 text-sm" aria-live="polite">
        <Rosette className="size-14 shrink-0" pleats={24} parts={[{ tone: "own", n: value ? 1 : 0 }, { tone: "blank", n: value ? 0 : 1 }]} />
        <span>{value ? <>Next, a six-digit code goes to the reader’s mailbox. Without it, nothing counts. <Link className="link" href="/sample">Vote on the whole sample</Link></> : "Fill in an oval, as a reader would."}</span>
      </p>
    </div>
  );
}
