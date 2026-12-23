"use client";
import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main id="main" className="mx-auto grid max-w-lg content-center px-4 py-16">
      <div className="sheet p-6 sm:p-8" role="alert">
        <h1 className="text-2xl">Something went wrong on our side</h1>
        <p className="mt-2 text-muted">Your data is safe. Try again. If it happens a second time, write to support{error.digest ? ` and mention ${error.digest}` : ""}.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <LinkButton href="/support" look="plain">
            Write to support
          </LinkButton>
        </div>
      </div>
    </main>
  );
}
