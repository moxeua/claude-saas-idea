"use client";
import { useState } from "react";
import { Button } from "../ui";

/** Text to copy, such as a template or a formula. */
export function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="border border-line bg-paper">
      <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-2 text-sm">
        <span className="font-semibold">{label}</span>
        <Button
          size="sm"
          look="plain"
          onClick={() =>
            void navigator.clipboard.writeText(text).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            })
          }
        >
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-sm whitespace-pre-wrap" tabIndex={0}>
        {text}
      </pre>
    </div>
  );
}
