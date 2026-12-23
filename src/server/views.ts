import "server-only";
import type { RefusalRow } from "@/components/app/refusals";
import { shortDate } from "@/lib/dates";
import type { listRefusals } from "./services/deliveries";

type Rows = Awaited<ReturnType<typeof listRefusals>>;
export const refusalRow = (r: Rows[number], withCampaign: boolean): RefusalRow => ({ id: r.id, rowNo: r.rowNo, reason: r.refusalReason, standing: r.standing, response: r.response, refused: r.refusedAt ? shortDate(r.refusedAt) : "", data: r.data, delivery: r.deliveryNumber, ...(withCampaign ? { campaign: r.campaign, client: r.client } : {}) });
export function refusalFilter(rows: Rows, wanted: string | undefined) {
  const counts = { open: 0, disputed: 0, agreed: 0 };
  for (const r of rows) if (r.response) counts[r.response]++;
  const show = wanted === "open" || wanted === "disputed" || wanted === "agreed" ? wanted : counts.open ? "open" : counts.disputed ? "disputed" : counts.agreed ? "agreed" : "open";
  return { counts, show, rows: rows.filter((r) => r.response === show) };
}
