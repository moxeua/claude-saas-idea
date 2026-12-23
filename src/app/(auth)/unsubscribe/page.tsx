import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { stopTipsAction } from "./actions";

export const metadata: Metadata = { title: "Stop tips", robots: { index: false } };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ u?: string; s?: string }> }) {
  const { u, s } = await searchParams;
  return (
    <>
      <h1 className="text-2xl">Stop tips by email</h1>
      <p className="mt-2 mb-6 text-muted">You still get messages about your account, your deliveries and payments.</p>
      <ActionForm action={stopTipsAction} done="Done. You will not get tips any more.">
        <input type="hidden" name="u" value={String(u ?? "")} />
        <input type="hidden" name="s" value={String(s ?? "")} />
        <Submit>Stop tips</Submit>
      </ActionForm>
    </>
  );
}
