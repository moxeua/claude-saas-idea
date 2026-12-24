import type { Metadata } from "next";
import { verifyOwner } from "@/server/services/accounts";
import { currentUser } from "@/server/session";
import { ConfirmAddress } from "./confirm";

export const metadata: Metadata = { title: "Confirm your email address", robots: { index: false } };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const link = typeof token === "string" ? token : "";
  const [user, owner] = [await currentUser(), await verifyOwner(link)];
  return <ConfirmAddress token={link} elsewhere={owner !== null && owner !== user?.id} />;
}
