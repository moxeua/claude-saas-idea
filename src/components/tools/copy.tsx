"use client";
import { useState } from "react";
import { Button } from "../ui";

export function CopyButton({ text, children, onCopy }: { text: () => string; children: string; onCopy?: () => void }) {
  const [state, setState] = useState<"" | "Copied" | "Select it and copy by hand">("");
  return (
    <Button look="plain" onClick={() => { onCopy?.(); navigator.clipboard.writeText(text()).then(() => setState("Copied"), () => setState("Select it and copy by hand")); setTimeout(() => setState(""), 3000); }}>
      <span aria-live="polite">{state || children}</span>
    </Button>
  );
}
