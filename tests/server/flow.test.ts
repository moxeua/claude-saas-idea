import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { packList, buildList } from "@/engine/lists";
import { database, withWorkspace } from "@/server/db/client";
import { deliveries, leads, users, workspaces } from "@/server/db/schema";
import { allowLeads, batchTable, editLead, readBatch, undoAllow } from "@/server/services/batches";
import { campaignLedgers, getCampaign, saveList, setCampaignStatus, updateCampaign, updateClient } from "@/server/services/campaigns";
import { answerRefusals, checkPasscode, clientFile, clientLeads, closeDue, createDelivery, importReport, listDeliveries, listRefusals, openByToken, readDelivery, revokeLink, statement, submitReview } from "@/server/services/deliveries";
import { getUsage } from "@/server/services/usage";
import { erasePerson } from "@/server/services/workspaces";
import { campaign, campaignInput, check, lead, leadsFrom, mailTo, person, setWorkspace, spec } from "./helpers";

const ledger = (workspaceId: string, id: string) => withWorkspace(workspaceId, async (tx) => (await campaignLedgers(tx, id))[0]!.ledger);
const sender = { email: "dana@seller.test", verified: true };
const deliver = (actor: Parameters<typeof createDelivery>[0], batchId: string, over: Partial<Parameters<typeof createDelivery>[1]> = {}, now?: Date) =>
  createDelivery(actor, { batchId, channel: "link", recipients: ["buyer@northwind.test"], message: "", passcode: "", replacements: 0, max: "", ...over }, sender, now);
const tokenOf = async (actor: Parameters<typeof createDelivery>[0], id: string) => (await readDelivery(actor, id)).link!.split("/d/")[1]!;

describe("checking a file", () => {
  let p: Awaited<ReturnType<typeof person>>;
  beforeAll(async () => void (p = await person("Mia")));

  it("stores results, counts usage once per person and survives a re-upload", async () => {
    const id = await campaign(p.actor);
    const rows = [...leadsFrom(8), { ...lead(20, { country: "France" }), row: 10 }, { ...lead(21, { email: "x@gmail.com" }), row: 11 }];
    const batch = await check(p.actor, id, rows);
    expect(batch).toMatchObject({ rowCount: 10, passed: 8, failed: 2, status: "checked" });
    expect(await getUsage(p.workspaceId)).toBe(10);
    await check(p.actor, id, rows);
    expect(await getUsage(p.workspaceId)).toBe(10);
    await check(p.actor, id, [...rows.slice(0, 2), { ...lead(30), row: 12 }]);
    expect(await getUsage(p.workspaceId)).toBe(11);
    const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, p.workspaceId));
    expect(w!.activatedAt).not.toBeNull();
  });
  it("keeps names and addresses out of the database in readable form", async () => {
    const rows = await (await database()).select().from(leads).where(eq(leads.workspaceId, p.workspaceId));
    const raw = JSON.stringify(rows.map((r) => ({ ...r, data: Buffer.from(r.data!).toString("latin1") })));
    expect(raw).not.toMatch(/company\d+\.example|Keller|IT Director/i);
  });
  it("corrects a value, allows an exception with a note and can take it back", async () => {
    const id = await campaign(p.actor);
    const batch = await check(p.actor, id, [lead(40), { ...lead(41, { country: "Frnace" }), row: 60 }, { ...lead(42, { country: "Canada" }), row: 61 }]);
    let view = await readBatch(p.actor, batch.id);
    const [, typo, canada] = view.leads;
    expect(view.rules).toEqual([{ rule: "country", n: 2, failed: 1 }]);
    await editLead(p.actor, typo!.id, { country: "USA" });
    view = await readBatch(p.actor, batch.id);
    expect(view.leads[1]).toMatchObject({ verdict: "pass" });
    expect(view.leads[1]!.data!.lead.fields.country).toBe("United States");
    expect(view.leads[1]!.data!.fixes.some((f) => f.why === "Changed by Mia")).toBe(true);
    await expect(allowLeads(p.actor, batch.id, [canada!.id], "")).rejects.toThrow("Say why");
    expect(await allowLeads(p.actor, batch.id, [canada!.id], "Client agreed by email")).toBe(1);
    expect((await readBatch(p.actor, batch.id)).ready).toBe(3);
    await undoAllow(p.actor, canada!.id);
    expect((await readBatch(p.actor, batch.id, { verdict: "fail" })).total).toBe(1);
    const table = await batchTable(p.actor, batch.id, ["fail"]);
    expect(table.rows[0]!.slice(0, 3)).toEqual(["61", "Fails", "Outside the target countries"]);
  });
  it("refuses a file that goes over the plan, stores nothing and says so once", async () => {
    const q = await person("Ned");
    await setWorkspace(q.workspaceId, { trialEndsAt: null });
    const id = await campaign(q.actor);
    await check(q.actor, id, leadsFrom(240));
    await expect(check(q.actor, id, leadsFrom(20, 300))).rejects.toThrow("10 are left this month on the Free plan");
    await expect(check(q.actor, id, leadsFrom(20, 300))).rejects.toThrow();
    expect(await getUsage(q.workspaceId)).toBe(240);
    expect(await mailTo(q.email, "usageBlocked")).toHaveLength(1);
    expect(await mailTo(q.email, "usageWarning")).toHaveLength(1);
    await campaign(q.actor, { name: "Second" });
    await expect(campaign(q.actor, { name: "Third" })).rejects.toThrow("The Free plan covers 2 active campaigns");
    await setCampaignStatus(q.actor, id, "finished");
    await campaign(q.actor, { name: "Third" });
    await expect(setCampaignStatus(q.actor, id, "active")).rejects.toThrow("2 active campaigns");
    await expect(check(q.actor, id, leadsFrom(1))).rejects.toThrow("This campaign is finished");
  });
  it("uses target account and do-not-send lists", async () => {
    const id = await campaign(p.actor);
    const targets = buildList("Targets", [{ company: "Company 70 Works" }, { domain: "company71.example" }]);
    const block = buildList("Customers", [{ domain: "company71.example" }]);
    await saveList(p.actor, { kind: "accounts", campaignId: id }, "Targets", packList(targets));
    await saveList(p.actor, { kind: "exclusion", campaignId: id }, "Customers", packList(block));
    const batch = await check(p.actor, id, [lead(70), lead(71), lead(72, { company: "Harbour Freight" })]);
    const view = await readBatch(p.actor, batch.id);
    expect(view.leads.map((l) => l.data!.findings.map((f) => f.rule))).toEqual([[], ["do_not_contact"], ["not_target_account"]]);
  });
  it("gives both workspaces extra leads after a referred team checks a file", async () => {
    const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, p.workspaceId));
    const friend = await person("Ora", { referral: w!.referralCode });
    await check(friend.actor, await campaign(friend.actor), leadsFrom(1));
    const rows = await (await database()).select().from(workspaces);
    for (const id of [p.workspaceId, friend.workspaceId]) expect(rows.find((r) => r.id === id)!.bonusLeads).toBe(500);
    expect(await mailTo(p.email, "referralJoined")).toHaveLength(1);
  });
});

describe("delivering and deciding", () => {
  it("delivers what passes, blocks it from being delivered again and lets the client decide on one page", async () => {
    const p = await person("Pia");
    const id = await campaign(p.actor, { price: 45, booked: 10 });
    const batch = await check(p.actor, id, [...leadsFrom(8), { ...lead(9, { country: "Peru" }), row: 20 }]);
    const { id: deliveryId } = await deliver(p.actor, batch.id, { passcode: "open sesame" });
    expect(await ledger(p.workspaceId, id)).toMatchObject({ delivered: 8, waiting: 8, billableCents: 0, undecidedCents: 8 * 4500, toDeliver: 2 });
    const [mail] = await mailTo("buyer@northwind.test", "delivery");
    expect(mail!.replyTo).toBe(sender.email);
    expect(mail!.body).toContain("passcode");
    expect(mail!.body).not.toContain("open sesame");
    expect((await getCampaign(p.workspaceId, id)).client.contactEmails).toEqual(["buyer@northwind.test"]);
    await expect(deliver(p.actor, batch.id)).rejects.toThrow("nothing to deliver");
    const again = await check(p.actor, id, leadsFrom(8));
    expect(again.failed).toBe(8);

    const token = await tokenOf(p.actor, deliveryId);
    expect(await openByToken("x".repeat(43))).toBeNull();
    const view = (await openByToken(token))!;
    expect(await checkPasscode(view.delivery, "wrong")).toBe(false);
    expect(await checkPasscode(view.delivery, "open sesame")).toBe(true);
    const list = await clientLeads(view);
    expect((await clientFile(view)).rows).toHaveLength(8);
    await expect(submitReview(view, { reviewer: "Bo", acceptRest: false, refusals: [] })).rejects.toThrow("Refuse at least one");
    await expect(submitReview(view, { reviewer: "Bo", acceptRest: true, refusals: [{ leadId: list[0]!.id, reason: "other" }] })).rejects.toThrow("Add a note");
    const result = await submitReview(view, {
      reviewer: "Bo",
      acceptRest: true,
      refusals: [
        { leadId: list[0]!.id, reason: "wrong_place", note: "Not in our region" },
        { leadId: list[1]!.id, reason: "bad_email", note: "Bounced" },
      ],
    });
    expect(result).toMatchObject({ accepted: 6, refused: 2 });
    const open = await listRefusals(p.actor, id);
    expect(open.map((r) => [r.refusalReason, r.standing]).sort()).toEqual([["bad_email", "cannot_tell"], ["wrong_place", "not_supported"]]);
    expect(open[0]!.data!.refusalNote).toBeTruthy();
    expect(await ledger(p.workspaceId, id)).toMatchObject({ accepted: 6, refused: 2, open: 2, owed: 0, billableCents: 6 * 4500 });

    const bounced = open.find((r) => r.refusalReason === "bad_email")!;
    const region = open.find((r) => r.refusalReason === "wrong_place")!;
    await answerRefusals(p.actor, [bounced.id], "agreed", "");
    await answerRefusals(p.actor, [region.id], "disputed", "Country is United States");
    expect(await ledger(p.workspaceId, id)).toMatchObject({ owed: 1, disputed: 1, replacementCostCents: 2000 });

    const more = await check(p.actor, id, [{ ...lead(50), row: 1 }]);
    await deliver(p.actor, more.id, { replacements: 1, channel: "elsewhere" });
    expect(await ledger(p.workspaceId, id)).toMatchObject({ owed: 0, replaced: 1, delivered: 9 });
    const s = await statement(p.actor, id);
    expect(s.rows).toHaveLength(9);
    expect(s.rows.find((r) => r[6]?.includes("location") || r[6]?.toLowerCase().includes("country") || r[7] === "Not in our region")![9]).toBe("Disputed");
    expect((await listDeliveries(p.workspaceId, id)).map((d) => [d.number, d.accepted, d.refused, d.waiting])).toEqual([[2, 0, 0, 1], [1, 6, 2, 0]]);
    await revokeLink(p.actor, deliveryId);
    expect(await openByToken(token)).toBeNull();
  });
  it("does not let an unconfirmed address send mail, or a client decide on someone else's delivery", async () => {
    const p = await person("Quin");
    const id = await campaign(p.actor);
    const a = await check(p.actor, id, leadsFrom(2));
    await expect(createDelivery(p.actor, { batchId: a.id, channel: "link", recipients: [], message: "", passcode: null, replacements: 0, max: null }, { ...sender, verified: false })).rejects.toThrow("Confirm your email");
    const first = await deliver(p.actor, a.id);
    const second = await deliver(p.actor, (await check(p.actor, id, leadsFrom(2, 10))).id);
    const view = (await openByToken(await tokenOf(p.actor, first.id)))!;
    const other = await readDelivery(p.actor, second.id);
    const r = await submitReview(view, { reviewer: "Bo", acceptRest: false, refusals: [{ leadId: other.leads[0]!.id, reason: "bad_email" }] });
    expect(r.refused).toBe(0);
  });
  it("ends the review period and accepts what was not refused, only if the campaign says so", async () => {
    const p = await person("Rae");
    const monday = new Date("2026-11-02T10:00:00Z");
    for (const [n, autoAccept] of [true, false].entries()) {
      const id = await campaign(p.actor, { autoAccept });
      const { id: d } = await deliver(p.actor, (await check(p.actor, id, leadsFrom(3, n * 10), monday)).id, {}, monday);
      expect((await readDelivery(p.actor, d)).delivery.reviewDueAt.toISOString().slice(0, 10)).toBe("2026-11-09");
      expect(await closeDue(p.workspaceId, new Date("2026-11-09T20:00:00Z"))).toBe(0);
      expect(await closeDue(p.workspaceId, new Date("2026-11-10T00:00:01Z"))).toBe(1);
      expect((await ledger(p.workspaceId, id)).accepted).toBe(autoAccept ? 3 : 0);
      const view = (await openByToken(await tokenOf(p.actor, d)))!;
      await expect(submitReview(view, { reviewer: "Bo", acceptRest: true, refusals: [] })).rejects.toThrow("review period has ended");
    }
  });
  it("imports a rejection report from the client's own system", async () => {
    const p = await person("Sol");
    const id = await campaign(p.actor);
    await deliver(p.actor, (await check(p.actor, id, leadsFrom(10))).id, { channel: "elsewhere", recipients: [] });
    const row = (n: number, i: number, reason: string) => ({ row: n, leadId: "", email: lead(i).fields.email!, name: "", company: "", reason, status: "" });
    const report = [row(2, 0, "Duplicate - already in database"), row(3, 1, "Invalid job title"), { ...row(4, 0, "Bounced"), email: "nobody@else.test" }];
    expect(await importReport(p.actor, id, report, true)).toEqual({ refused: 2, accepted: 8, already: 0, unmatched: [{ row: 4, who: "nobody@else.test" }] });
    expect(await importReport(p.actor, id, report, true)).toMatchObject({ refused: 0, already: 2 });
    expect((await listRefusals(p.actor, id)).map((r) => r.refusalReason).sort()).toEqual(["known", "wrong_title"]);
    expect((await ledger(p.workspaceId, id)).accepted).toBe(8);
  });
  it("counts company limits over earlier deliveries, and frees a place when a lead is refused", async () => {
    const p = await person("Tia");
    const id = await campaign(p.actor, { spec: spec({ perCompany: 2 }) });
    const same = (i: number, row: number) => ({ ...lead(i, { company: "Initech", email: `person${i}@initech.example` }), row });
    const { id: d } = await deliver(p.actor, (await check(p.actor, id, [same(0, 2), same(1, 3)])).id);
    const third = await check(p.actor, id, [same(2, 2)]);
    expect(third.failed).toBe(1);
    const view = (await openByToken(await tokenOf(p.actor, d)))!;
    await submitReview(view, { reviewer: "Bo", acceptRest: true, refusals: [{ leadId: (await clientLeads(view))[0]!.id, reason: "bad_email" }] });
    expect((await check(p.actor, id, [same(2, 2)])).passed).toBe(1);
  });
  it("applies the client's own column names and order", async () => {
    const p = await person("Uma");
    const id = await campaign(p.actor);
    const { client } = await getCampaign(p.workspaceId, id);
    await updateClient(p.actor, client.id, { name: client.name, contactEmails: [], layout: [{ source: "email", header: "Email Address" }, { source: "full_name", header: "Contact" }] });
    const { id: d } = await deliver(p.actor, (await check(p.actor, id, leadsFrom(1))).id);
    const file = await clientFile((await openByToken(await tokenOf(p.actor, d)))!);
    expect(file.headers).toEqual(["Email Address", "Contact"]);
    expect(file.rows[0]![1]).toBe("Maya Kelleraa");
  });
  it("erases one person everywhere and never sends them again", async () => {
    const p = await person("Vic");
    const id = await campaign(p.actor);
    await deliver(p.actor, (await check(p.actor, id, leadsFrom(3))).id);
    const email = lead(1).fields.email!;
    expect((await erasePerson(p.actor, ` ${email.toUpperCase()} `, true)).leads).toBe(1);
    const rows = await (await database()).select().from(leads).where(and(eq(leads.workspaceId, p.workspaceId), eq(leads.campaignId, id)));
    expect(rows.filter((r) => r.data === null)).toHaveLength(1);
    const other = await campaign(p.actor, {}, "Another client");
    expect((await check(p.actor, other, [lead(1)])).failed).toBe(1);
    expect((await ledger(p.workspaceId, id)).delivered).toBe(3);
  });
  it("rechecks held leads after the spec changes and keeps delivered ones", async () => {
    const p = await person("Wes");
    const id = await campaign(p.actor);
    const batch = await check(p.actor, id, leadsFrom(4));
    await deliver(p.actor, batch.id, { max: 2 });
    await updateCampaign(p.actor, id, campaignInput({ spec: spec({ countries: ["DE"] }) }));
    await expect(deliver(p.actor, batch.id)).rejects.toThrow("nothing to deliver");
    const rows = await (await database()).select().from(deliveries).where(eq(deliveries.campaignId, id));
    expect(rows).toHaveLength(1);
    expect((await (await database()).select().from(users).where(eq(users.id, p.userId)))).toHaveLength(1);
  });
});
