import { env } from "@/server/env";
import { Notice } from "../ui";

export const operatorName = () => env().LEGAL_NAME ?? "the operator of this website";

/** Until the operator is named, legal texts say that they are drafts. */
export function DraftNotice() {
  if (env().LEGAL_NAME && env().LEGAL_ADDRESS) return null;
  return (
    <Notice kind="warning" title="Draft">
      This text takes effect when the operator&apos;s name and address are shown here. Until then the service is a preview.
    </Notice>
  );
}
export function Operator() {
  const { LEGAL_NAME, LEGAL_ADDRESS, SUPPORT_EMAIL } = env();
  return (
    <p>
      {LEGAL_NAME ?? "Name of the operator, to be added"}
      <br />
      {LEGAL_ADDRESS ?? "Address, to be added"}
      {SUPPORT_EMAIL && (
        <>
          <br />
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </>
      )}
    </p>
  );
}
