import type { Metadata } from "next";
import { Backtester } from "./backtester";

export const metadata: Metadata = {
  title: "Test a past lead delivery",
  description: "Upload a lead file you already delivered and the client's rejection report. See which refusals were visible in the file before you sent it. Free, no account, runs in your browser.",
  alternates: { canonical: "/backtest" },
};

export default function BacktestPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h1 className="text-3xl">Which refusals could you have seen coming?</h1>
      <p className="mt-3 mb-8 max-w-prose text-lg text-muted">Take a delivery the client has already judged. Passmuster checks the file as it was, compares the result with the rejection report, and shows what it would have found and what it would have missed. Both files stay in your browser.</p>
      <Backtester />
    </div>
  );
}
