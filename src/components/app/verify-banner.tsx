"use client";
import { useState } from "react";
import { resendVerificationAction } from "@/app/(auth)/actions";
import { ActionButton } from "../forms";
import { Notice } from "../ui";

export function VerifyBanner({ email }: { email: string }) {
  const [sent, setSent] = useState(false);
  return (
    <Notice
      kind="warning"
      title="Confirm your email address"
      action={
        sent ? (
          <span role="status" className="font-semibold">
            Sent
          </span>
        ) : (
          <ActionButton size="sm" look="plain" action={resendVerificationAction} busy="Sending" then={() => setSent(true)}>
            Send it again
          </ActionButton>
        )
      }
    >
      We sent a link to {email}. You can set everything up now. Making a ballot public and inviting colleagues work once the address is confirmed.
    </Notice>
  );
}
