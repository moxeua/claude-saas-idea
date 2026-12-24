"use client";
import { useState } from "react";
import type { Shown } from "@/app/(paper)/[publication]/[ballot]/actions";
import { ended, many } from "@/lib/words";
import { Rosette } from "../rosette";
import { Button } from "../ui";

export function ReceiptCard({ receipt, paper, title, url, daily, phase, shared, closes, onMore }: { receipt: Shown; paper: string; title: string; url: string; daily: boolean; phase: "nominate" | "vote"; shared: boolean; closes: string; onMore?: () => void }) {
  return (
    <div className="slide-in grid items-start gap-x-12 gap-y-8 md:grid-cols-[minmax(0,1fr)_19rem]" role="status">
      <div>
        <h2 className="text-3xl">Your {phase === "vote" ? "ballot is" : "names are"} in</h2>
        <p className="mt-3 max-w-prose text-lg">{phase === "vote" && title.trim().endsWith("?") ? `You answered “${title}”` : phase === "vote" ? `You voted in ${many(receipt.categories, "category", "categories")} of ${ended(title)}${receipt.total > receipt.categories ? ` With what you sent before, your ballot now has ${receipt.total}.` : ""}` : `We passed ${many(receipt.categories, "nomination")} on to ${paper}. They check the names before voting opens.`}</p>
        <p className="mt-3 max-w-prose text-muted">{daily ? "This ballot takes one vote a day. Come back tomorrow." : phase === "vote" ? `You can change your choice until ${closes}.` : "You can still add names or change them."} {shared && "This browser does not remember you. To change something, use the same email address again."}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Share url={url} title={title} />
          {onMore && <Button look="quiet" onClick={onMore}>Back to the ballot</Button>}
        </div>
      </div>
      <div className="sheet relative p-5">
        <Rosette className="mx-auto mb-4 h-36" pleats={36} parts={[{ tone: "own", n: 1 }]} tails="own" unfold><path d="m41 51 7 7 13-15" fill="none" stroke="var(--color-ink)" strokeWidth="5" /></Rosette>
        <dl className="grid gap-3 text-sm">
          <div><dt className="text-muted">Your receipt number</dt><dd className="font-mono text-lg font-bold" data-testid="receipt">{receipt.receipt}</dd></div>
          {receipt.mark && <div><dt className="text-muted">Mark of the public record right now</dt><dd className="font-mono">{receipt.mark}</dd></div>}
        </dl>
        <p className="mt-4 border-t border-line pt-3 text-sm text-muted">Keep a picture of this. On the page <a className="link" href={`${url}/count`}>How the votes are counted</a> you can ask what became of your vote, and test that the record was not rewritten since.</p>
      </div>
    </div>
  );
}

export function Share({ url, title, label = "Tell a friend" }: { url: string; title: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button look="own" onClick={async () => {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return void navigator.share({ url, title }).catch(() => {});
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }}>
      <span aria-live="polite">{copied ? "Link copied" : label}</span>
    </Button>
  );
}
