// ULC Engine database schema (Postgres / Neon, EU).
// One row per person, per client, per document, per campaign; every client-scoped table carries client_id.
import { pgTable, pgEnum, text, boolean, timestamp, integer, jsonb, uuid, uniqueIndex, index, primaryKey } from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["partner", "team", "compliance", "founder"]);
export const flowEnum = pgEnum("flow", ["A", "B"]);
export const visibilityEnum = pgEnum("visibility", ["internal", "founder", "review"]);
export const stageEnum = pgEnum("stage", [
  "intake", "assessed_preliminary", "assessed", "interview_offered", "interviewed", "reassessed",
  "review_call_booked", "proposal_sent", "client", "g01_passed", "g02_passed", "declined", "closed",
]);

/** People who may sign in. Sign-in is refused for any email not here (or inactive). */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  name: text("name"),
  role: roleEnum("role").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
}, (t) => [uniqueIndex("users_email_uq").on(t.email)]);

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  flow: flowEnum("flow").notNull().default("A"),
  stage: stageEnum("stage").notNull().default("intake"),
  regulatedCategory: text("regulated_category"),
  country: text("country"),
  synthetic: boolean("synthetic").notNull().default(false),
  /** Founder contact and intake fields (Flow A): name, email, role, company, language, source, referrer. */
  profile: jsonb("profile").$type<Record<string, string>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("clients_slug_uq").on(t.slug)]);

/** Scoped access for compliance reviewers and founders (partners and team see every client). */
export const clientMembers = pgTable("client_members", {
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.clientId, t.userId] })]);

/** Reports, briefs, transcripts... Markdown/JSON body stored inline; large files go to Blob (S2). */
export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // e.g. v75_internal, founder_report, interview_brief, transcript, market_summary
  title: text("title").notNull(),
  visibility: visibilityEnum("visibility").notNull().default("internal"),
  releasedToFounderAt: timestamp("released_to_founder_at", { withTimezone: true }),
  format: text("format").notNull().default("markdown"), // markdown | json | blob
  body: text("body"),
  blobPath: text("blob_path"),
  sourcePath: text("source_path"),
  filename: text("filename"),
  contentType: text("content_type"),
  sizeBytes: integer("size_bytes"),
  uploadedBy: text("uploaded_by"),
  sha256: text("sha256").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("documents_client_idx").on(t.clientId), uniqueIndex("documents_client_kind_sha_uq").on(t.clientId, t.kind, t.sha256)]);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  month: text("month").notNull(), // yyyy-mm
  status: text("status").notNull().default("draft"), // draft | in_review | approved | exported | published
  complianceDue: text("compliance_due"),
  ulcDue: text("ulc_due"),
  pieces: integer("pieces").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("campaigns_client_month_uq").on(t.clientId, t.month)]);

/** Timeline + audit log (decisions, publishes, who opened a confidential document). */
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actor: text("actor").notNull(), // email or "engine"
  type: text("type").notNull(),
  detail: jsonb("detail"),
}, (t) => [index("events_client_idx").on(t.clientId, t.at)]);

export const jobStatusEnum = pgEnum("job_status", ["queued", "running", "waiting_answers", "done", "failed", "blocked", "cancelled"]);

/**
 * Engine jobs. The app queues them; the engine worker on ULC's machine claims one at a time, runs the
 * scripts (intake, V7.5, interview brief) and publishes the results back. Long runs never happen inside Vercel.
 */
export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // assessment (intake + V7.5 run 1 + interview brief)
  status: jobStatusEnum("status").notNull().default("queued"),
  input: jsonb("input").$type<Record<string, unknown>>(), // e.g. founder answers to open questions
  requestedBy: text("requested_by").notNull(),
  claimedBy: text("claimed_by"),
  step: text("step"), // current step shown in the app
  message: text("message"), // last message, shown to staff
  exitCode: integer("exit_code"),
  costUsd: text("cost_usd"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }),
}, (t) => [index("jobs_client_idx").on(t.clientId, t.createdAt), index("jobs_status_idx").on(t.status, t.createdAt)]);
