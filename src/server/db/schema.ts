import { bigint, boolean, customType, date, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { RuleCode, Spec, Verdict } from "@/engine/types";
import type { LayoutColumn } from "@/lib/layout";
import type { PlanId } from "@/lib/plans";

const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
  toDriver: (v) => Buffer.from(v),
  fromDriver: (v) => (typeof v === "string" ? Buffer.from((v as string).slice(2), "hex") : v),
});
const at = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => at("created_at").notNull().defaultNow();

export type Role = "owner" | "admin" | "member";
export type LeadStatus = "held" | "delivered" | "accepted" | "refused";
export type StandingCode = "supported" | "not_supported" | "cannot_tell" | "outside_spec";
export type ResponseCode = "open" | "agreed" | "disputed";

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: at("email_verified_at"),
  tipsOptOut: boolean("tips_opt_out").notNull().default(false),
  createdAt: created(),
  lastSeenAt: at("last_seen_at").notNull().defaultNow(),
});

export const workspaces = pgTable("workspaces", {
  id: id(),
  name: text("name").notNull(),
  currency: text("currency").notNull().default("USD"),
  dataKey: bytes("data_key").notNull(),
  plan: text("plan").$type<PlanId>().notNull().default("free"),
  billingInterval: text("billing_interval").$type<"month" | "year">(),
  billingStatus: text("billing_status").$type<"none" | "active" | "past_due" | "paused" | "canceled">().notNull().default("none"),
  paddleCustomerId: text("paddle_customer_id"),
  paddleSubscriptionId: text("paddle_subscription_id"),
  periodEndsAt: at("period_ends_at"),
  cancelsAt: at("cancels_at"),
  trialEndsAt: at("trial_ends_at"),
  grantedPlan: text("granted_plan").$type<PlanId>(),
  grantedUntil: at("granted_until"),
  billingEventAt: at("billing_event_at"),
  retentionDays: integer("retention_days").notNull().default(90),
  referralCode: text("referral_code").notNull(),
  referredBy: uuid("referred_by"),
  bonusLeads: integer("bonus_leads").notNull().default(0),
  bonusUntil: at("bonus_until"),
  referralRewardedAt: at("referral_rewarded_at"),
  activatedAt: at("activated_at"),
  suspendedAt: at("suspended_at"),
  createdAt: created(),
});

export const memberships = pgTable("memberships", {
  workspaceId: uuid("workspace_id").notNull(),
  userId: uuid("user_id").notNull(),
  role: text("role").$type<Role>().notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.workspaceId, t.userId] })]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull(),
  workspaceId: uuid("workspace_id"),
  userAgent: text("user_agent").notNull().default(""),
  createdAt: created(),
  expiresAt: at("expires_at").notNull(),
});

export const authTokens = pgTable("auth_tokens", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"verify" | "reset">().notNull(),
  userId: uuid("user_id").notNull(),
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
  createdAt: created(),
});

export const invites = pgTable("invites", {
  id: id(),
  tokenHash: text("token_hash").notNull(),
  workspaceId: uuid("workspace_id").notNull(),
  email: text("email").notNull(),
  role: text("role").$type<"admin" | "member">().notNull(),
  invitedBy: uuid("invited_by"),
  expiresAt: at("expires_at").notNull(),
  acceptedAt: at("accepted_at"),
  createdAt: created(),
});

export const clients = pgTable("clients", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  name: text("name").notNull(),
  contactEmails: text("contact_emails").array().notNull().default([]),
  layout: jsonb("layout").$type<LayoutColumn[]>().notNull().default([]),
  archivedAt: at("archived_at"),
  createdAt: created(),
});

export const campaigns = pgTable("campaigns", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  clientId: uuid("client_id").notNull(),
  name: text("name").notNull(),
  status: text("status").$type<"active" | "finished">().notNull().default("active"),
  spec: jsonb("spec").$type<Spec>().notNull(),
  booked: integer("booked").notNull().default(0),
  priceCents: integer("price_cents"),
  costCents: integer("cost_cents"),
  currency: text("currency").notNull().default("USD"),
  billingBasis: text("billing_basis").$type<"accepted" | "delivered">().notNull().default("accepted"),
  startsOn: date("starts_on", { mode: "string" }),
  endsOn: date("ends_on", { mode: "string" }),
  reviewDays: integer("review_days").notNull().default(5),
  reviewDayKind: text("review_day_kind").$type<"business" | "calendar">().notNull().default("business"),
  autoAccept: boolean("auto_accept").notNull().default(true),
  createdAt: created(),
});

export const lists = pgTable("lists", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  clientId: uuid("client_id"),
  campaignId: uuid("campaign_id"),
  kind: text("kind").$type<"accounts" | "exclusion">().notNull(),
  name: text("name").notNull(),
  payload: bytes("payload").notNull(),
  entries: integer("entries").notNull(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const batches = pgTable("batches", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  fileName: text("file_name").notNull(),
  status: text("status").$type<"uploading" | "checked">().notNull().default("uploading"),
  source: text("source").$type<"upload" | "api">().notNull().default("upload"),
  rowCount: integer("row_count").notNull().default(0),
  passed: integer("passed").notNull().default(0),
  toCheck: integer("to_check").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  createdBy: uuid("created_by"),
  createdAt: created(),
  checkedAt: at("checked_at"),
});

export const batchChunks = pgTable("batch_chunks", {
  workspaceId: uuid("workspace_id").notNull(),
  batchId: uuid("batch_id").notNull(),
  seq: integer("seq").notNull(),
  payload: bytes("payload").notNull(),
}, (t) => [primaryKey({ columns: [t.batchId, t.seq] })]);

export const deliveries = pgTable("deliveries", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  number: integer("number").notNull(),
  channel: text("channel").$type<"link" | "elsewhere">().notNull(),
  tokenHash: text("token_hash"),
  tokenSealed: bytes("token_sealed"),
  passcodeHash: text("passcode_hash"),
  recipients: text("recipients").array().notNull().default([]),
  message: text("message").notNull().default(""),
  leadCount: integer("lead_count").notNull(),
  replacementCount: integer("replacement_count").notNull().default(0),
  deliveredAt: at("delivered_at").notNull().defaultNow(),
  reviewDueAt: at("review_due_at").notNull(),
  remindedAt: at("reminded_at"),
  openedAt: at("opened_at"),
  openCount: integer("open_count").notNull().default(0),
  downloadedAt: at("downloaded_at"),
  reviewedAt: at("reviewed_at"),
  reviewerName: text("reviewer_name").notNull().default(""),
  closedAt: at("closed_at"),
  revokedAt: at("revoked_at"),
  createdBy: uuid("created_by"),
});

export const leads = pgTable("leads", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  campaignId: uuid("campaign_id").notNull(),
  clientId: uuid("client_id").notNull(),
  batchId: uuid("batch_id").notNull(),
  deliveryId: uuid("delivery_id"),
  rowNo: integer("row_no").notNull(),
  data: bytes("data"),
  emailFp: text("email_fp"),
  domainFp: text("domain_fp"),
  companyFp: text("company_fp"),
  personFp: text("person_fp"),
  verdict: text("verdict").$type<Verdict>().notNull(),
  rules: text("rules").array().$type<RuleCode[]>().notNull().default([]),
  allowedRules: text("allowed_rules").array().$type<RuleCode[]>().notNull().default([]),
  status: text("status").$type<LeadStatus>().notNull().default("held"),
  refusalReason: text("refusal_reason"),
  refusedAt: at("refused_at"),
  standing: text("standing").$type<StandingCode>(),
  response: text("response").$type<ResponseCode>(),
  respondedAt: at("responded_at"),
  purgedAt: at("purged_at"),
  createdAt: created(),
});

export const apiKeys = pgTable("api_keys", {
  id: id(),
  workspaceId: uuid("workspace_id").notNull(),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(),
  keyHash: text("key_hash").notNull(),
  createdBy: uuid("created_by"),
  createdAt: created(),
  lastUsedAt: at("last_used_at"),
  revokedAt: at("revoked_at"),
});

export const usage = pgTable("usage", {
  workspaceId: uuid("workspace_id").notNull(),
  period: text("period").notNull(),
  leads: integer("leads").notNull().default(0),
  warnedAt: at("warned_at"),
  blockedAt: at("blocked_at"),
}, (t) => [primaryKey({ columns: [t.workspaceId, t.period] })]);

export const auditLog = pgTable("audit_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  workspaceId: uuid("workspace_id").notNull(),
  userId: uuid("user_id"),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: created(),
});

export const events = pgTable("events", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  workspaceId: uuid("workspace_id"),
  userId: uuid("user_id"),
  visitor: text("visitor"),
  path: text("path"),
  props: jsonb("props").$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  createdAt: created(),
});

export const emails = pgTable("emails", {
  id: id(),
  workspaceId: uuid("workspace_id"),
  recipient: text("recipient").notNull(),
  template: text("template").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  body: text("body").notNull(),
  replyTo: text("reply_to"),
  status: text("status").$type<"queued" | "sent" | "failed" | "held">().notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  error: text("error"),
  providerId: text("provider_id"),
  dedupeKey: text("dedupe_key"),
  createdAt: created(),
  sentAt: at("sent_at"),
});

export const supportMessages = pgTable("support_messages", {
  id: id(),
  workspaceId: uuid("workspace_id"),
  userId: uuid("user_id"),
  email: text("email").notNull(),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  status: text("status").$type<"open" | "closed">().notNull().default("open"),
  createdAt: created(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").notNull(),
  windowStart: at("window_start").notNull(),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.key, t.windowStart] })]);

export const billingEvents = pgTable("billing_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  occurredAt: at("occurred_at").notNull(),
  workspaceId: uuid("workspace_id"),
  outcome: text("outcome").notNull(),
  receivedAt: at("received_at").notNull().defaultNow(),
});
