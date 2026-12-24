import { bigint, boolean, customType, date, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { AsideReason, KeepReason, RemoveReason, Rules } from "@/lib/ballot";
import type { CallState } from "@/lib/calls";
import type { PaidPlan, PlanId } from "@/lib/plans";
import type { Finding, Status, Trace } from "@/integrity/types";
import type { CountResult } from "../services/result";

const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
  toDriver: (v) => Buffer.from(v),
  fromDriver: (v) => (typeof v === "string" ? Buffer.from((v as string).slice(2), "hex") : v),
});
const at = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => at("created_at").notNull().defaultNow();
const workspace = () => uuid("workspace_id").notNull();
const ballot = () => uuid("ballot_id").notNull();

export type Role = "owner" | "editor" | "seller";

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
  dataKey: bytes("data_key").notNull(),
  plan: text("plan").$type<PlanId>().notNull().default("free"),
  billingInterval: text("billing_interval").$type<"month" | "year">(),
  billingStatus: text("billing_status").$type<"none" | "active" | "past_due" | "paused" | "canceled">().notNull().default("none"),
  paddleCustomerId: text("paddle_customer_id"),
  paddleSubscriptionId: text("paddle_subscription_id"),
  periodEndsAt: at("period_ends_at"),
  cancelsAt: at("cancels_at"),
  firstPaidAt: at("first_paid_at"),
  grantedPlan: text("granted_plan").$type<PaidPlan>(),
  grantedUntil: at("granted_until"),
  billingEventAt: at("billing_event_at"),
  suspendedAt: at("suspended_at"),
  createdAt: created(),
});

export const memberships = pgTable("memberships", {
  workspaceId: workspace(),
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
  workspaceId: workspace(),
  email: text("email").notNull(),
  role: text("role").$type<Exclude<Role, "owner">>().notNull(),
  invitedBy: uuid("invited_by"),
  expiresAt: at("expires_at").notNull(),
  acceptedAt: at("accepted_at"),
  createdAt: created(),
});

export const images = pgTable("images", {
  id: id(),
  workspaceId: workspace(),
  mime: text("mime").notNull(),
  bytes: bytes("bytes").notNull(),
  createdAt: created(),
});

export const publications = pgTable("publications", {
  id: id(),
  workspaceId: workspace(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  place: text("place").notNull(),
  country: text("country").notNull(),
  region: text("region"),
  timezone: text("timezone").notNull(),
  color: text("color").notNull().default("#1b3fc4"),
  logoId: uuid("logo_id"),
  website: text("website"),
  replyTo: text("reply_to"),
  stripeSecret: bytes("stripe_secret"),
  createdAt: created(),
});

export const ballots = pgTable("ballots", {
  id: id(),
  workspaceId: workspace(),
  publicationId: uuid("publication_id").notNull(),
  practiceOf: uuid("practice_of"),
  kind: text("kind").$type<"ballot" | "poll">().notNull().default("ballot"),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  intro: text("intro").notNull().default(""),
  year: integer("year").notNull(),
  rules: jsonb("rules").$type<Rules>().notNull(),
  nominateFrom: at("nominate_from"),
  nominateUntil: at("nominate_until"),
  voteFrom: at("vote_from"),
  voteUntil: at("vote_until"),
  publishedAt: at("published_at"),
  namesReadyAt: at("names_ready_at"),
  openedAt: at("opened_at"),
  closedAt: at("closed_at"),
  finishedAt: at("finished_at"),
  winnersAt: at("winners_at"),
  removedAt: at("removed_at"),
  judgedAt: at("judged_at"),
  purgedAt: at("purged_at"),
  copiedFrom: uuid("copied_from"),
  result: jsonb("result").$type<CountResult>(),
  createdAt: created(),
});

export const groups = pgTable("groups", { id: id(), workspaceId: workspace(), ballotId: ballot(), name: text("name").notNull(), position: integer("position").notNull() });
export const categories = pgTable("categories", { id: id(), workspaceId: workspace(), ballotId: ballot(), groupId: uuid("group_id").notNull(), name: text("name").notNull(), position: integer("position").notNull() });

export const shops = pgTable("shops", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  name: text("name").notNull(),
  contact: text("contact").notNull(),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull(),
  tokenSealed: bytes("token_sealed").notNull(),
  confirmedAt: at("confirmed_at"),
  acceptedAt: at("accepted_at"),
  refusedAt: at("refused_at"),
  createdAt: created(),
});

export type NomineeStatus = "proposed" | "approved" | "merged" | "removed";
export const nominees = pgTable("nominees", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  categoryId: uuid("category_id").notNull(),
  name: text("name").notNull(),
  nameKey: text("name_key").notNull(),
  /** As it stood when voting opened. Every later spelling is compared with this one. */
  openingName: text("opening_name"),
  status: text("status").$type<NomineeStatus>().notNull(),
  mergedInto: uuid("merged_into"),
  source: text("source").$type<"staff" | "reader" | "last_year">().notNull().default("staff"),
  removedReason: text("removed_reason").$type<RemoveReason>(),
  removedAfterOpening: boolean("removed_after_opening").notNull().default(false),
  removedBy: text("removed_by").$type<"publisher" | "fairest">(),
  shopId: uuid("shop_id"),
  about: text("about").notNull().default(""),
  link: text("link"),
  imageId: uuid("image_id"),
  createdAt: created(),
});

/** What is kept about how somebody voted, until 180 days after the winners. */
export type StoredTrace = Pick<Trace, "opened" | "activeMs" | "mail" | "net" | "device">;

export const voters = pgTable("voters", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  phase: text("phase").$type<"nominate" | "vote">().notNull().default("vote"),
  email: bytes("email"),
  emailCode: text("email_code"),
  receipt: text("receipt").notNull(),
  optInAt: at("opt_in_at"),
  optInText: text("opt_in_text"),
  trace: jsonb("trace").$type<StoredTrace>(),
  country: text("country"),
  region: text("region"),
  status: text("status").$type<Status>().notNull().default("counted"),
  reasons: jsonb("reasons").$type<Finding[]>().notNull().default([]),
  decision: text("decision").$type<"keep" | "aside">(),
  decidedReason: text("decided_reason").$type<KeepReason | AsideReason>(),
  lookAskedAt: at("look_asked_at"),
  lookAnsweredAt: at("look_answered_at"),
  lookAnswer: boolean("look_answer"),
  /** Practice runs only: what kind of invented voter this is. */
  invented: text("invented"),
  createdAt: created(),
});

export const picks = pgTable("picks", {
  ballotId: ballot(),
  workspaceId: workspace(),
  voterId: uuid("voter_id").notNull(),
  categoryId: uuid("category_id").notNull(),
  nomineeId: uuid("nominee_id").notNull(),
  day: date("day").notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.voterId, t.categoryId, t.day] })]);

export interface TicketPayload {
  picks: Record<string, string>;
  names: Record<string, string>;
  optIn: string | null;
  shared: boolean;
  trace: StoredTrace;
}
export const tickets = pgTable("tickets", {
  net: text("net"),
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  phase: text("phase").$type<"nominate" | "vote">().notNull(),
  email: bytes("email"),
  emailCode: text("email_code").notNull(),
  codeHash: text("code_hash").notNull(),
  linkHash: text("link_hash").notNull(),
  payload: jsonb("payload").$type<TicketPayload>(),
  attempts: integer("attempts").notNull().default(0),
  sentAt: at("sent_at").notNull().defaultNow(),
  usedAt: at("used_at"),
});

export const voterKeys = pgTable("voter_keys", { keyHash: text("key_hash").primaryKey(), workspaceId: workspace(), ballotId: ballot(), voterId: uuid("voter_id").notNull(), createdAt: created() });
export const paperVotes = pgTable("paper_votes", { workspaceId: workspace(), ballotId: ballot(), categoryId: uuid("category_id").notNull(), nomineeId: uuid("nominee_id").primaryKey(), votes: integer("votes").notNull(), createdAt: created() });
export const advertisers = pgTable("advertisers", { ballotId: uuid("ballot_id").primaryKey(), workspaceId: workspace(), names: bytes("names"), entries: integer("entries").notNull(), updatedAt: at("updated_at").notNull().defaultNow() });

export type OfferKind = "entry" | "category" | "ballot" | "winner";
export const offers = pgTable("offers", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  kind: text("kind").$type<OfferKind>().notNull(),
  name: text("name").notNull(),
  about: text("about").notNull().default(""),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull(),
  places: integer("places"),
  paymentLink: text("payment_link"),
  open: boolean("open").notNull().default(true),
  createdAt: created(),
});
export type OrderStatus = "reserved" | "paid" | "late" | "cancelled";
export const orders = pgTable("orders", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  offerId: uuid("offer_id").notNull(),
  shopId: uuid("shop_id").notNull(),
  kind: text("kind").$type<OfferKind>().notNull(),
  nomineeId: uuid("nominee_id"),
  categoryId: uuid("category_id"),
  status: text("status").$type<OrderStatus>().notNull().default("reserved"),
  reservedUntil: at("reserved_until").notNull(),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull(),
  paidAt: at("paid_at"),
  paidBy: text("paid_by").$type<"staff" | "stripe">(),
  paymentRef: text("payment_ref"),
  sponsorName: text("sponsor_name").notNull().default(""),
  sponsorLink: text("sponsor_link"),
  imageId: uuid("image_id"),
  createdAt: created(),
});

export const calls = pgTable("calls", {
  ballotId: ballot(),
  workspaceId: workspace(),
  nameKey: text("name_key").notNull(),
  state: text("state").$type<CallState>().notNull().default("open"),
  phone: text("phone").notNull().default(""),
  note: text("note").notNull().default(""),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.ballotId, t.nameKey] })]);

export const rises = pgTable("rises", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  categoryId: uuid("category_id").notNull(),
  nomineeId: uuid("nominee_id").notNull(),
  /** A sudden rise, or the first place of a category. */
  kind: text("kind").$type<"rise" | "first">().notNull().default("rise"),
  fromAt: at("from_at").notNull(),
  toAt: at("to_at").notNull(),
  votes: integer("votes").notNull(),
  usual: integer("usual").notNull(),
  place: integer("place").notNull(),
  voterIds: uuid("voter_ids").array().notNull(),
  others: uuid("others").array(),
  askedAt: at("asked_at"),
  outcome: text("outcome").$type<"left" | "aside">(),
});

export type RecordDetail = Record<string, string | number | boolean | null>;
export const record = pgTable("record", {
  ballotId: ballot(),
  workspaceId: workspace(),
  line: integer("line").notNull(),
  at: at("at").notNull(),
  who: text("who").notNull(),
  action: text("action").notNull(),
  detail: jsonb("detail").$type<RecordDetail>().notNull().default({}),
  previous: text("previous").notNull(),
  mark: text("mark").notNull(),
}, (t) => [primaryKey({ columns: [t.ballotId, t.line] })]);

export const notes = pgTable("notes", { id: id(), workspaceId: workspace(), ballotId: ballot(), userId: uuid("user_id"), about: text("about").notNull().default(""), note: text("note").notNull(), createdAt: created() });
export const reports = pgTable("reports", {
  id: id(),
  workspaceId: workspace(),
  ballotId: ballot(),
  nomineeId: uuid("nominee_id"),
  kind: text("kind").$type<"wrong" | "remove" | "abuse">().notNull(),
  message: text("message").notNull(),
  email: text("email").notNull(),
  status: text("status").$type<"open" | "closed">().notNull().default("open"),
  createdAt: created(),
});

export const NOBODY = "00000000-0000-0000-0000-000000000000";
export type CountKind = "ballot_viewed" | "picks_started" | "code_sent" | "vote_confirmed" | "nominee_viewed" | "link_clicked" | "poster_made";
export const counts = pgTable("counts", { workspaceId: workspace(), ballotId: ballot(), nomineeId: uuid("nominee_id").notNull().default(NOBODY), day: date("day").notNull(), kind: text("kind").$type<CountKind>().notNull(), n: integer("n").notNull().default(0) }, (t) => [primaryKey({ columns: [t.ballotId, t.nomineeId, t.day, t.kind] })]);

export const auditLog = pgTable("audit_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  workspaceId: workspace(),
  userId: uuid("user_id"),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: created(),
});

/** Ballots we prepared for a paper. Only their private link opens them. */
export const readyBallots = pgTable("ready_ballots", {
  id: id(),
  tokenHash: text("token_hash").notNull(),
  paper: text("paper").notNull(),
  place: text("place").notNull(),
  title: text("title").notNull(),
  sourceUrl: text("source_url").notNull(),
  tree: jsonb("tree").$type<{ name: string; categories: { name: string; nominees: { name: string }[] }[] }[]>().notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
  expiresAt: at("expires_at").notNull(),
  openedAt: at("opened_at"),
  takenAt: at("taken_at"),
});

export const facts = pgTable("facts", { key: text("key").primaryKey(), payload: jsonb("payload").$type<unknown>().notNull(), updatedAt: at("updated_at").notNull().defaultNow() });
export const gone = pgTable("gone", { path: text("path").primaryKey(), at: at("at").notNull().defaultNow() });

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
  /** The name shown as the sender. The address is always ours. */
  sender: text("sender"),
  replyTo: text("reply_to"),
  urgent: boolean("urgent").notNull().default(false),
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
