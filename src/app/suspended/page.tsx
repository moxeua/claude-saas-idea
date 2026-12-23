import type { Metadata } from "next";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: "Workspace suspended", robots: { index: false } };

export default function SuspendedPage() {
  return (
    <>
      <h1 className="text-2xl">This workspace is suspended</h1>
      <p className="mt-2 mb-6 text-muted">Your data is still there. Write to support to find out why and what to do.</p>
      <LinkButton href="/support">Write to support</LinkButton>
    </>
  );
}
