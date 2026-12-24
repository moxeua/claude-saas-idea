import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { database, withWorkspace } from "@/server/db/client";
import { ballots, categories, gone, memberships, nominees, publications, record, sessions, users, voters, workspaces } from "@/server/db/schema";
import { acceptInvite, changePassword, createWorkspace, deleteAccount, logIn, requestReset, resetPassword, signUp, verifyEmail } from "@/server/services/accounts";
import { changeRole, deleteWorkspace, inviteMember, listMembers, removeMember } from "@/server/services/workspaces";
import { limit } from "@/server/limits";
import { getBallot } from "@/server/services/ballots";
import { isGone } from "@/server/services/public";
import { mailTo, openBallot, paidPlan, PASSWORD, person, rowsOf, vote } from "./helpers";

const tokenIn = (body: string) => /(?:token=|invite\/)([\w-]{40,})/.exec(body)![1]!;

describe("accounts", () => {
  it("AC47 signs up and confirms the address once", async () => {
    const { userId, workspaceId } = await signUp({ name: "Ana", email: " Ana@Paper.test ", password: PASSWORD });
    const [mail] = await mailTo("ana@paper.test", "verify");
    const token = tokenIn(mail!.body);
    expect(await verifyEmail(token, { userId, password: "" })).toEqual({ userId });
    expect(await verifyEmail(token, { userId, password: "" })).toBeNull();
    expect(await mailTo("ana@paper.test", "welcome")).toHaveLength(1);
    const [w] = await (await database()).select().from(workspaces).where(eq(workspaces.id, workspaceId));
    expect(w).toMatchObject({ name: "Ana", plan: "free" });
    expect(await createWorkspace(userId, "Second")).not.toBe(workspaceId);
  });
  it("refuses a second account, weak passwords and wrong sign-ins", async () => {
    const p = await person("Ben");
    await expect(signUp({ name: "B", email: p.email.toUpperCase(), password: PASSWORD })).rejects.toThrow("already an account");
    await expect(signUp({ name: "B", email: "new@paper.test", password: "aaaaaaaaaaaa" })).rejects.toThrow("too easy");
    await expect(logIn(p.email, "wrong password!")).rejects.toThrow("not right");
    await expect(logIn("nobody@paper.test", PASSWORD)).rejects.toThrow("The email or password is not right.");
    expect(await logIn(p.email, PASSWORD)).toEqual({ userId: p.userId });
  });
  it("AC47 resets a password once and signs out other devices", async () => {
    const p = await person("Cy");
    const db = await database();
    await db.insert(sessions).values({ id: `s-${p.userId}`, userId: p.userId, expiresAt: new Date(Date.now() + 1e6) });
    await requestReset(p.email);
    await requestReset("nobody@paper.test");
    const token = tokenIn((await mailTo(p.email, "reset"))[0]!.body);
    await expect(resetPassword(token, "short")).rejects.toThrow("10 characters");
    await resetPassword(token, "another long password");
    await expect(resetPassword(token, "third long password")).rejects.toThrow("expired or was already used");
    expect(await db.select().from(sessions).where(eq(sessions.userId, p.userId))).toHaveLength(0);
    await expect(logIn(p.email, PASSWORD)).rejects.toThrow();
    await changePassword(p.userId, "none", "another long password", PASSWORD);
    await logIn(p.email, PASSWORD);
  });
  it("AC48 invites within the plan and only the invited address can join", async () => {
    const a = await person("Dov");
    const b = await person("Eli");
    await expect(inviteMember(a.actor, { email: b.email, role: "editor" })).rejects.toThrow("The Free plan covers 1 person");
    await paidPlan(a.workspaceId);
    await inviteMember(a.actor, { email: b.email, role: "editor" });
    const token = tokenIn((await mailTo(b.email, "invite"))[0]!.body);
    await expect(acceptInvite(token, { userId: a.userId, email: a.email })).rejects.toThrow("This invitation is for");
    await expect(acceptInvite(token, { name: "x", password: PASSWORD })).rejects.toThrow("already an account");
    await acceptInvite(token, { userId: b.userId, email: b.email });
    expect((await listMembers(a.workspaceId)).members).toHaveLength(2);
    await expect(changeRole(a.actor, a.userId, "editor")).rejects.toThrow("at least one owner");
    await expect(removeMember(a.actor, a.userId)).rejects.toThrow("at least one owner");
    await inviteMember(a.actor, { email: "c@paper.test", role: "seller" });
    await expect(inviteMember(a.actor, { email: "d@paper.test", role: "seller" })).rejects.toThrow("The Town plan covers 3 people");
  });
  it("creates an account from an invitation with the address confirmed", async () => {
    const a = await person("Fay");
    await paidPlan(a.workspaceId);
    await inviteMember(a.actor, { email: "new-colleague@paper.test", role: "seller" });
    const token = tokenIn((await mailTo("new-colleague@paper.test"))[0]!.body);
    const { userId } = await acceptInvite(token, { name: "New", password: PASSWORD });
    const [u] = await (await database()).select().from(users).where(eq(users.id, userId));
    expect(u!.emailVerifiedAt).not.toBeNull();
    await expect(acceptInvite(token, { name: "New", password: PASSWORD })).rejects.toThrow("expired or was already used");
  });
  it("AC64 deletes an account with everything in it, and leaves only a note at its addresses", async () => {
    const p = await person("Gil");
    const { id, page, tree } = await openBallot(p.actor);
    await vote(page, "reader@example.com", { [tree[0]!.categories[0]!.id]: tree[0]!.categories[0]!.nominees[0]!.id });
    const { ballot, publication } = await getBallot(p.workspaceId, id);
    await expect(deleteAccount(p.userId, PASSWORD)).rejects.toThrow("only owner");
    await expect(deleteWorkspace(p.actor, "wrong")).rejects.toThrow("exactly");
    // The account goes by the name of its first paper.
    await expect(deleteWorkspace(p.actor, "Gil")).rejects.toThrow("exactly");
    await deleteWorkspace(p.actor, publication.name);
    const db = await database();
    for (const t of [ballots, publications, categories, nominees, voters, record]) expect(await db.select().from(t).where(eq(t.workspaceId, p.workspaceId))).toHaveLength(0);
    expect(await db.select().from(gone).where(eq(gone.path, `${publication.slug}/${ballot.slug}`))).toHaveLength(1);
    expect(await isGone(`${publication.slug}/${ballot.slug}`)).not.toBeNull();
    await deleteAccount(p.userId, PASSWORD);
    expect(await db.select().from(memberships).where(eq(memberships.userId, p.userId))).toHaveLength(0);
  });
  it("stops after too many attempts", async () => {
    for (let i = 0; i < 3; i++) await limit("test", 3, 600);
    await expect(limit("test", 3, 600)).rejects.toThrow("Too many attempts");
  });
});

describe("AC49 separation between publishers", () => {
  it("hides every row of another publisher, even without a where clause", async () => {
    const a = await person("Hal");
    const b = await person("Ida");
    const { id, page, tree } = await openBallot(a.actor);
    await vote(page, "reader@example.com", { [tree[0]!.categories[0]!.id]: tree[0]!.categories[0]!.nominees[0]!.id });
    const db = await database();
    const tables = rowsOf<{ t: string }>(await db.execute(sql`select c.table_name as t from information_schema.columns c join pg_class k on k.relname = c.table_name where c.column_name = 'workspace_id' and k.relrowsecurity`)).map((r) => r.t);
    expect(tables.length).toBeGreaterThanOrEqual(20);
    for (const table of tables) {
      // Accounts, invites and mails are not open to this role at all.
      const seen = await withWorkspace(b.workspaceId, (tx) => tx.execute(sql.raw(`select count(*)::int as n from ${table} where workspace_id = '${a.workspaceId}'`))).catch((e: Error & { cause?: { code?: string } }) => { expect(e.cause?.code, table).toBe("42501"); return [{ n: 0 }]; });
      expect(rowsOf<{ n: number }>(seen)[0]!.n, table).toBe(0);
    }
    expect(await withWorkspace(b.workspaceId, (tx) => tx.update(ballots).set({ title: "taken" }).where(eq(ballots.id, id)).returning())).toHaveLength(0);
    expect(await withWorkspace(b.workspaceId, (tx) => tx.delete(voters).returning())).toHaveLength(0);
    await expect(withWorkspace(b.workspaceId, (tx) => tx.insert(publications).values({ workspaceId: a.workspaceId, name: "planted", slug: "planted", place: "x", country: "US", timezone: "UTC" }))).rejects.toThrow();
    await expect(getBallot(b.workspaceId, id)).rejects.toThrow("does not exist");
  });
  it("lets nobody change or remove a line of the record", async () => {
    const a = await person("Mo");
    const { id } = await openBallot(a.actor);
    await expect(withWorkspace(a.workspaceId, (tx) => tx.update(record).set({ who: "x" }).where(eq(record.ballotId, id)))).rejects.toThrow();
    await expect(withWorkspace(a.workspaceId, (tx) => tx.delete(record).where(eq(record.ballotId, id)))).rejects.toThrow();
    await expect((await database()).update(record).set({ who: "x" }).where(eq(record.ballotId, id))).rejects.toThrow();
  });
  it("cannot read accounts or billing through the customer role", async () => {
    const p = await person("Jo");
    for (const table of ["users", "workspaces", "sessions", "emails", "billing_events"]) await expect(withWorkspace(p.workspaceId, (tx) => tx.execute(sql.raw(`select * from ${table}`))), table).rejects.toThrow();
  });
  it("cannot decrypt with another workspace's key", async () => {
    const a = await person("Kai");
    const b = await person("Lou");
    const sealed = a.actor.vault.sealJson({ email: "x" }, "voter:1");
    expect(() => b.actor.vault.openJson(sealed, "voter:1")).toThrow();
    expect(() => a.actor.vault.openJson(sealed, "voter:2")).toThrow();
    expect(a.actor.vault.fingerprint("email:x")).not.toBe(b.actor.vault.fingerprint("email:x"));
  });
});
