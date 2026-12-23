import type { Metadata } from "next";
import { CopyField } from "@/components/forms";
import { Notice, PageTitle, Sheet } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { REFERRAL_LEADS, REFERRAL_MONTHS } from "@/lib/plans";
import { env } from "@/server/env";
import { countReferred } from "@/server/services/referrals";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Refer a team" };

export default async function ReferPage() {
  const { workspace: w } = await requireContext();
  const { joined, active } = await countReferred(w.id);
  const bonus = w.bonusUntil && w.bonusUntil > new Date() ? w.bonusUntil : null;
  return (
    <>
      <PageTitle lead={`When a team you referred checks its first file, both of you get ${REFERRAL_LEADS} extra leads a month for ${REFERRAL_MONTHS} months.`}>Refer a team</PageTitle>
      {bonus && (
        <Notice kind="done">
          You have {w.bonusLeads} extra leads a month until {longDate(bonus)}.
        </Notice>
      )}
      <Sheet className="grid gap-4">
        <h2 className="text-lg">Your link</h2>
        <CopyField label="Your referral link" value={`${env().APP_URL}/signup?ref=${w.referralCode}`} />
        <p className="text-muted">
          {joined === 0 ? "Nobody has signed up with it yet." : `${joined} ${joined === 1 ? "team has" : "teams have"} signed up with it, and ${active} ${active === 1 ? "has" : "have"} checked a file.`} Another referral restarts the {REFERRAL_MONTHS} months. It does not add more leads on top.
        </p>
      </Sheet>
    </>
  );
}
