"use client";
import { useRouter } from "next/navigation";
import { campaignStatusAction, deleteCampaignAction } from "@/app/app/actions";
import { ActionButton, ConfirmButton } from "../forms";

export function DeleteCampaign({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmButton look="danger" title={`Delete ${name}?`} text="All files, deliveries and refusals of this campaign are deleted. This cannot be undone." confirm="Delete campaign" action={() => deleteCampaignAction(id)} then={() => router.push("/app")}>
      Delete campaign
    </ConfirmButton>
  );
}
export function CampaignStatus({ id, status }: { id: string; status: "active" | "finished" }) {
  return (
    <ActionButton look="quiet" action={() => campaignStatusAction(id, status === "active" ? "finished" : "active")}>
      {status === "active" ? "Mark as finished" : "Reopen"}
    </ActionButton>
  );
}
