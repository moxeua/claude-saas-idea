import type { Metadata } from "next";
import { Checker } from "./checker";

export const metadata: Metadata = {
  title: "Check a lead file against a campaign spec",
  description: "Free checker for B2B lead files. Finds wrong titles, countries, company sizes, duplicates, personal emails and too many leads per company. The file stays in your browser.",
  alternates: { canonical: "/check" },
};

export default function CheckPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="text-3xl">Check a lead file against a campaign spec</h1>
      <p className="mt-3 mb-8 max-w-prose text-lg text-muted">Upload the leads, fill in what the client asked for, and see which ones they can refuse. Free, no account. The file is read in your browser and is not sent to us.</p>
      <Checker />
    </div>
  );
}
