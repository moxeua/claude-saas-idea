import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { database, withWorkspace } from "@/server/db/client";
import { campaigns, clients, leads, memberships, sessions, users, workspaces } from "@/server/db/schema";
import { acceptInvite, changePassword, createWorkspace, deleteAccount, logIn, requestReset, resetPassword, signUp, verifyEmail } from "@/server/services/accounts";
import { changeRole, createApiKey, deleteWorkspace, inviteMember, listApiKeys, listMembers, removeMember } from "@/server/services/workspaces";
import { limit } from "@/server/limits";
import { campaign, check, leadsFrom, mailTo, PASSWORD, person, setWorkspace } from "./helpers";

const tokenIn = (body: string) => /(?:token=|invite\/)([\w-]{40,})/.exec(body)![1]!;

describe("accounts", () => {
  it("signs up, confirms the address once and gives one trial", async () => {
    const { userId, workspaceId } = await signUp({ name: "Ana", email: " Ana@Seller.test ", password: PASSWORD, workspace: "Ana Leads" });
    const [mail] = await mailTo("ana@seller.test", "verify");
    const token = tokenIn(mail!.body);
    expect(await verifyEmail(token)).toEqual({ userId });
    expect(await verifyEmail(token)).toBeNull();
    expect(await mailTo("ana@seller.test", "welcome")).toHaveLength(1);
    const db = await database();
    const [w] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
    expect(w!.trialEndsAt!.getTime()).toBeGreaterThan(Date.now() + 13 * 86_400_000);
    const second = await createWorkspace(userId, "Second");
    expect((await db.select().from(workspaces).where(eq(workspaces.id, second)))[0]!.trialEndsAt).toBeNull();
  });
  it("refuses a second account, weak passwords and wrong sign-ins", async () => {
    const p = await person("Ben");
    await expect(signUp({ name: "B", email: p.email.toUpperCase(), password: PASSWORD, workspace: "x" })).rejects.toThrow("already an account");
    await expect(signUp({ name: "B", email: "new@seller.test", password: "aaaaaaaaaaaa", workspace: "x" })).rejects.toThrow("too easy");
    await expect(logIn(p.email, "wrong password!")).rejects.toThrow("not right");
    await expect(logIn("nobody@seller.test", PASSWORD)).rejects.toThrow("The email or password is not right.");
    expect(await logIn(p.email, PASSWORD)).toEqual({ userId: p.userId });
  });
  it("resets a password once and signs out other devices", async () => {
    const p = await person("Cy");
    const db = await database();
    await db.insert(sessions).values({ id: `s-${p.userId}`, userId: p.userId, expiresAt: new Date(Date.now() + 1e6) });
    await requestReset(p.email);
    await requestReset("nobody@seller.test");
    const token = tokenIn((await mailTo(p.email, "reset"))[0]!.body);
    await expect(resetPassword(token, "short")).rejects.toThrow("10 characters");
    await resetPassword(token, "another long password");
    await expect(resetPassword(token, "third long password")).rejects.toThrow("expired or was already used");
    expect(await db.select().from(sessions).where(eq(sessions.userId, p.userId))).toHaveLength(0);
    await expect(logIn(p.email, PASSWORD)).rejects.toThrow();
    await changePassword(p.userId, "none", "another long password", PASSWORD);
    await logIn(p.email, PASSWORD);
  });
  it("invites within the plan and only the invited address can join", async () => {
    const a = await person("Dov");
    const b = await person("Eli");
    await inviteMember(a.actor, { email: b.email, role: "member" });
    const token = tokenIn((await mailTo(b.email, "invite"))[0]!.body);
    await expect(acceptInvite(token, { userId: a.userId, email: a.email })).rejects.toThrow("This invitation is for");
    await expect(acceptInvite(token, { name: "x", password: PASSWORD })).rejects.toThrow("already an account");
    await acceptInvite(token, { userId: b.userId, email: b.email });
    expect((await listMembers(a.workspaceId)).members).toHaveLength(2);
    await expect(changeRole(a.actor, a.userId, "member")).rejects.toThrow("at least one owner");
    await expect(removeMember(a.actor, a.userId)).rejects.toThrow("at least one owner");
    await setWorkspace(a.workspaceId, { trialEndsAt: null });
    await expect(inviteMember(a.actor, { email: "c@seller.test", role: "member" })).rejects.toThrow("The Free plan covers 1 person");
  });
  it("creates an account from an invitation with the address confirmed", async () => {
    const a = await person("Fay");
    await inviteMember(a.actor, { email: "new-colleague@seller.test", role: "admin" });
    const token = tokenIn((await mailTo("new-colleague@seller.test"))[0]!.body);
    const { userId } = await acceptInvite(token, { name: "New", password: PASSWORD });
    const [u] = await (await database()).select().from(users).where(eq(users.id, userId));
    expect(u!.emailVerifiedAt).not.toBeNull();
    await expect(acceptInvite(token, { name: "New", password: PASSWORD })).rejects.toThrow("expired or was already used");
  });
  it("deletes a workspace with everything in it, then the account", async () => {
    const p = await person("Gil");
    const id = await campaign(p.actor);
    await check(p.actor, id, leadsFrom(3));
    await expect(deleteAccount(p.userId, PASSWORD)).rejects.toThrow("only owner");
    await expect(deleteWorkspace(p.actor, "wrong")).rejects.toThrow("exactly");
    await deleteWorkspace(p.actor, "Gil Leads");
    const db = await database();
    for (const t of [campaigns, clients, leads]) expect(await db.select().from(t).where(eq(t.workspaceId, p.workspaceId))).toHaveLength(0);
    await deleteAccount(p.userId, PASSWORD);
    expect(await db.select().from(memberships).where(eq(memberships.userId, p.userId))).toHaveLength(0);
  });
  it("stops after too many attempts", async () => {
    for (let i = 0; i < 3; i++) await limit("test", 3, 600);
    await expect(limit("test", 3, 600)).rejects.toThrow("Too many attempts");
  });
});

describe("separation between workspaces", () => {
  it("hides every row of another workspace, even without a where clause", async () => {
    const a = await person("Hal");
    const b = await person("Ida");
    const campaignA = await campaign(a.actor);
    await check(a.actor, campaignA, leadsFrom(5));
    await createApiKey(a.actor, "key");
    for (const table of ["clients", "campaigns", "lists", "batches", "batch_chunks", "deliveries", "leads", "api_keys", "usage", "audit_log"]) {
      const seen = await withWorkspace(b.workspaceId, (tx) => tx.execute(sql.raw(`select count(*)::int as n from ${table} where workspace_id = '${a.workspaceId}'`)));
      expect((seen as unknown as { rows: { n: number }[] }).rows[0]!.n, table).toBe(0);
    }
    expect(await withWorkspace(b.workspaceId, (tx) => tx.update(campaigns).set({ name: "taken" }).where(eq(campaigns.id, campaignA)).returning())).toHaveLength(0);
    expect(await withWorkspace(b.workspaceId, (tx) => tx.delete(leads).returning())).toHaveLength(0);
    await expect(withWorkspace(b.workspaceId, (tx) => tx.insert(clients).values({ workspaceId: a.workspaceId, name: "planted" }))).rejects.toThrow();
    await expect(check(b.actor, campaignA, leadsFrom(1))).rejects.toThrow("Campaign not found");
    expect(await listApiKeys(b.workspaceId)).toHaveLength(0);
  });
  it("cannot read accounts or billing through the customer role", async () => {
    const p = await person("Jo");
    for (const table of ["users", "workspaces", "sessions", "emails", "billing_events"]) await expect(withWorkspace(p.workspaceId, (tx) => tx.execute(sql.raw(`select * from ${table}`))), table).rejects.toThrow();
  });
  it("cannot decrypt with another workspace's key", async () => {
    const a = await person("Kai");
    const b = await person("Lou");
    const sealed = a.actor.vault.sealJson({ email: "x" }, "lead:1");
    expect(() => b.actor.vault.openJson(sealed, "lead:1")).toThrow();
    expect(() => a.actor.vault.openJson(sealed, "lead:2")).toThrow();
    expect(a.actor.vault.fingerprint("email:x")).not.toBe(b.actor.vault.fingerprint("email:x"));
  });
});
