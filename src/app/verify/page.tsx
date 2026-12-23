import type { Metadata } from "next";
import { ConfirmAddress } from "./confirm";

export const metadata: Metadata = { title: "Confirm your email address", robots: { index: false } };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ConfirmAddress token={typeof token === "string" ? token : ""} />;
}
