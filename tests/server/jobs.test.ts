import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { database } from "@/server/db/client";
import { emails, leads, users } from "@/server/db/schema";
import { resetEnvForTests } from "@/server/env";
import { sendEmail } from "@/server/email/send";
import { closeSupport, funnel, grantPlan, listWorkspacesForAdmin, setSuspended, supportInbox } from "@/server/services/admin";
import { createDelivery, openByToken, readDelivery } from "@/server/services/deliveries";
import { runJobs } from "@/server/services/jobs";
import { askSupport, stopTips, stopTipsLink } from "@/server/services/support";
import { campaign, check, leadsFrom, mailTo, person } from "./helpers";

const DAY = 86_400_000;
const later = (days: number) => new Date(Date.now() + days * DAY);
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.RESEND_API_KEY;
  resetEnvForTests();
});

describe("scheduled work", () => {
  it("reminds the client once, ends the review and empties old lead details", async () => {
    const p = await person("Amy");
    const id = await campaign(p.actor, { reviewDays: 10, reviewDayKind: "calendar" });
    const batch = await check(p.actor, id, leadsFrom(3));
    const d = await createDelivery(p.actor, { batchId: batch.id, channel: "link", recipients: ["amy-client@northwind.test"], message: "", passcode: null, replacements: 0, max: null }, { email: p.email, verified: true });
    await runJobs(later(2));
    expect(await mailTo("amy-client@northwind.test", "windowClosing")).toHaveLength(0);
    await runJobs(later(9));
    await runJobs(later(9.1));
    const [mail, ...more] = await mailTo("amy-client@northwind.test", "windowClosing");
    expect(more).toHaveLength(0);
    expect(mail!.body).toContain("3 leads from Amy Leads have not been reviewed");
    await runJobs(later(12));
    expect((await readDelivery(p.actor, d.id)).delivery.closedAt).not.toBeNull();
    await runJobs(later(91));
    const rows = await (await database()).select().from(leads).where(eq(leads.workspaceId, p.workspaceId));
    expect(rows.every((r) => r.data === null && r.emailFp && r.status === "accepted")).toBe(true);
    expect((await readDelivery(p.actor, d.id)).leads[0]!.data).toBeNull();
    expect((await check(p.actor, id, leadsFrom(3), later(80))).failed).toBe(3);
  });
  it("tells owners about the trial once before and once after", async () => {
    const p = await person("Bob");
    for (const day of [5, 12, 12.5, 14.5, 15]) await runJobs(later(day));
    expect(await mailTo(p.email, "trialEnding")).toHaveLength(1);
    expect(await mailTo(p.email, "trialEnded")).toHaveLength(1);
  });
  it("sends one setup tip, and none to people who said stop", async () => {
    const a = await person("Cat");
    const b = await person("Dan");
    const link = new URL(stopTipsLink(b.userId));
    expect(await stopTips(b.userId, "wrong")).toBe(false);
    expect(await stopTips(a.userId, link.searchParams.get("s")!)).toBe(false);
    expect(await stopTips(b.userId, link.searchParams.get("s")!)).toBe(true);
    await runJobs(later(3));
    await runJobs(later(4));
    expect(await mailTo(a.email, "setup")).toHaveLength(1);
    expect(await mailTo(b.email, "setup")).toHaveLength(0);
    expect((await (await database()).select().from(users).where(eq(users.id, b.userId)))[0]!.tipsOptOut).toBe(true);
  });
  it("sends email through the provider, tries again after an outage and forgets the text afterwards", async () => {
    process.env.RESEND_API_KEY = "re_test";
    resetEnvForTests();
    vi.stubGlobal("fetch", async () => new Response("down", { status: 503 }));
    await sendEmail("retry@seller.test", "supportReceived", { topic: "x" });
    expect((await mailTo("retry@seller.test"))[0]).toMatchObject({ status: "queued", attempts: 1 });
    const sent: { to: string[] }[] = [];
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return Response.json({ id: "mail_1" });
    });
    await runJobs(later(0.1));
    expect((await mailTo("retry@seller.test"))[0]).toMatchObject({ status: "sent", html: "", body: "", providerId: "mail_1" });
    expect(sent.some((s) => s.to[0] === "retry@seller.test")).toBe(true);
    vi.stubGlobal("fetch", async () => new Response("bad address", { status: 422 }));
    await sendEmail("broken@seller.test", "supportReceived", { topic: "x" });
    expect((await mailTo("broken@seller.test"))[0]).toMatchObject({ status: "failed" });
  });
});

describe("support and admin", () => {
  it("stores a question, tells the inbox and can be closed", async () => {
    await askSupport({ email: "who@else.test", topic: "An idea", message: "Please add a dark mode." });
    const [m] = await supportInbox();
    expect(m).toMatchObject({ topic: "An idea", status: "open" });
    expect((await mailTo("admin@passmuster.test", "supportNew"))[0]!.replyTo).toBe("who@else.test");
    await closeSupport(m!.id, true);
    expect((await supportInbox())[0]!.status).toBe("closed");
    await expect(askSupport({ email: "who@else.test", topic: "An idea", message: "hi" })).rejects.toThrow();
  });
  it("lists workspaces, gives plans and suspends", async () => {
    const p = await person("Ed", { workspace: "Percent 100% Leads" });
    const id = await campaign(p.actor);
    const batch = await check(p.actor, id, leadsFrom(2));
    const d = await createDelivery(p.actor, { batchId: batch.id, channel: "link", recipients: [], message: "", passcode: null, replacements: 0, max: null }, { email: p.email, verified: true });
    const token = (await readDelivery(p.actor, d.id)).link!.split("/d/")[1]!;
    await grantPlan(p.workspaceId, "network", 30);
    const [row] = await listWorkspacesForAdmin("100% L");
    expect(row).toMatchObject({ name: "Percent 100% Leads", owner: p.email, people: 1, used: 2, plan: { reason: "granted", leads: 50_000 } });
    expect(await listWorkspacesForAdmin("%%%")).toHaveLength(0);
    await setSuspended(p.workspaceId, true);
    expect(await openByToken(token)).toBeNull();
    await expect(check(p.actor, id, leadsFrom(1, 5))).rejects.toThrow("suspended");
    const f = await funnel(30);
    expect(f.steps.find((s) => s.key === "delivery_created")!.n).toBeGreaterThanOrEqual(1);
    expect((await (await database()).select().from(emails)).length).toBeGreaterThan(0);
  });
});
