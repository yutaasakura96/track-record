/**
 * Track Record — database schema.
 *
 * This file and `docs/04-database-schema.md` are kept literally in sync.
 * If they disagree, that is a bug in one of them, not a matter of interpretation.
 *
 * Conventions (docs/04 §0):
 *   - snake_case columns, plural table names
 *   - text primary keys generated with nanoid(), matching Better Auth
 *   - created_at / updated_at on every table
 *   - user_id on every record-bearing table; EVERY query filters by it
 *   - MONTH PRECISION on the record's calendar columns: `date` with the day
 *     pinned to `01`, never rendered. Forms collect month and year only.
 *     `happened_on` on `application_steps` and `interviews` are the day-precision
 *     dates, and the first says why.
 */
import {
  pgTable, pgEnum, text, integer, bigint, boolean, timestamp, date, jsonb, doublePrecision,
  index, uniqueIndex, customType, primaryKey, check, foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * `bytea` is documented in Drizzle's v1 beta docs but is NOT exported by
 * drizzle-orm 0.45.2. Defined here until it lands in stable.
 */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/* ------------------------------------------------------------------ enums */

export const provenance = pgEnum("provenance", ["measured", "attested", "generated"]);
export const disclosure = pgEnum("disclosure", ["public", "restricted", "private"]);
export const factStatus = pgEnum("fact_status", ["candidate", "accepted", "rejected"]);
export const employmentType = pgEnum("employment_type", [
  "full_time", "contract", "dispatch", "part_time", "independent",
]);
export const educationOutcome = pgEnum("education_outcome", [
  "graduated", "completed", "withdrawn", "expected",
]);
/**
 * The rung, not the country's name for it. The English résumé register has to
 * decide whether a row is below university level, and until this column existed
 * the only signal on the row was the institution's NAME — which kept a
 * Philippine senior high school whose name contains "College" and dropped a
 * middle school, three samples running (`docs/06`, 2026-09-06).
 *
 * Stage-neutral on purpose. Most of this record's schooling is not Japanese, so
 * 中学校/高校 would be the wrong label at the point the row is stored; the 履歴書
 * register maps a rung to Japanese wording where Japanese wording belongs.
 * `vocational` is a rung rather than a track because a completed non-degree
 * programme is what the 履歴書 prints under 免許・資格 (`docs/06`, 2026-09-06).
 */
export const educationLevel = pgEnum("education_level", [
  "secondary_lower", "secondary_upper", "vocational", "tertiary", "postgraduate",
]);
/**
 * What a certification is, for the documents that sort them (issue #107). The
 * English résumé lists `technical` ones under Certifications, writes `language`
 * ones on its Languages line and leaves `other` out — a driving licence is not
 * something an employer reading English screens on. The Japanese documents
 * print every kind: 免許・資格 is where a licence belongs.
 *
 * Required. Migration 0027 classified rows by name but called every
 * non-language row technical, a driving licence included, and left the column
 * nullable, so a row added after it without a kind printed as technical — a
 * TOEIC score under Certifications. Migration 0028 classified those rows again
 * and made the column NOT NULL (`docs/06`, 2026-10-22).
 */
export const certificationKind = pgEnum("certification_kind", ["technical", "language", "other"]);
/** The page an English document is laid out on. A4 unless the author says otherwise (issue #107). */
export const paperSize = pgEnum("paper_size", ["a4", "letter"]);
export const renderKind = pgEnum("render_kind", [
  "english_resume", "rirekisho", "shokumu_keirekisho", "career_story_en", "career_story_ja",
]);
export const versionOrigin = pgEnum("version_origin", ["accepted", "restored", "edited"]);
export const proposalStatus = pgEnum("proposal_status", ["pending", "accepted", "dismissed"]);
export const generationStatus = pgEnum("generation_status", ["generating", "ready", "failed"]);
/** Who wrote a proposal: the app's own model call, or Claude through the MCP server's `save_render`. */
export const proposalOrigin = pgEnum("proposal_origin", ["generated", "mcp"]);
export const importStatus = pgEnum("import_status", ["queued", "extracting", "ready", "failed"]);
export const chunkStatus = pgEnum("chunk_status", ["pending", "done", "failed"]);
/**
 * Why a fact is on the author's list to check (issue #57). `confidential`: it
 * may name a client, a person or an internal system. `number`: its claim states
 * a number. `unsure`: the importer was not sure the passage says it. `repeat`:
 * it likely restates a fact already in the record, and may disagree with it.
 */
export const factFlagKind = pgEnum("fact_flag_kind", ["confidential", "number", "unsure", "repeat"]);
/**
 * The fixed list an application's status is taken from (issue #70): seven
 * steps in order, then the two ways of closing. `src/shared/application.ts`
 * holds the same list and the rules for moving through it.
 */
export const applicationStatus = pgEnum("application_status", [
  "not_applied", "applied", "resume_passed", "interview_1", "interview_2", "interview_final", "offer",
  "rejected", "withdrawn",
]);
/**
 * Which interview an entry is a note of (issue #72): one of the three
 * interview steps, under the names `application_status` gives them, or `other`
 * for a conversation that is not a round and never moves the status.
 */
export const interviewRound = pgEnum("interview_round", ["interview_1", "interview_2", "interview_final", "other"]);
/**
 * What a recording on an interview entry is: a link to one kept elsewhere
 * (issue #74), or an audio file uploaded to the recordings bucket (#76).
 */
export const recordingKind = pgEnum("recording_kind", ["link", "upload"]);

/* --------------------------------------------------- auth (Better Auth) */

/**
 * Better Auth owns these tables and their migrations. Its DEFAULTS are singular
 * table names with camelCase columns (`user`, `session`, `userId`, `expiresAt`);
 * the names below therefore MUST be mirrored by `modelName`/`fields` overrides in
 * the Better Auth config, or the auth tables become the only ones in the database
 * following different conventions. See docs/04 §3.1.
 *
 * Regenerate with `npm run auth:generate` and reconcile — do not hand-edit drift.
 *
 * `users.id` IS the person. There is no separate `person` table.
 */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  ...timestamps,
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  ...timestamps,
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  // The OIDC issuer — `https://accounts.google.com` — written by Better Auth
  // 1.7.0 through 1.7.2, which looked an account up by (issuer, account_id).
  // 1.7.3 went back to (provider_id, account_id) and no longer writes it, so it
  // is nullable and kept for the rows that hold it (decision log 2026-11-17,
  // Better Auth's 1.7 upgrade guide).
  issuer: text("issuer"),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  ...timestamps,
}, (t) => [
  index("accounts_user_idx").on(t.userId),
  uniqueIndex("accounts_provider_account_idx").on(t.providerId, t.accountId),
]);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ...timestamps,
});

/* -------------------------------------------- the MCP connector (OAuth) */

/*
 * The tables Better Auth's `jwt` and `@better-auth/mcp` plugins write, for the
 * claude.ai connector (`docs/specs/mcp-spike.md`, decision log 2026-11-17).
 * Like the four tables above they belong to the library: their fields are its
 * fields, named in this schema's conventions, and `createAuth` maps each model
 * to its table here. A token row names the user it was issued to; the record
 * itself is still read only through queries that filter by `user_id`.
 */

/** The signing keys for access tokens. The private key is encrypted with `BETTER_AUTH_SECRET`. */
export const jwks = pgTable("jwks", {
  id: text("id").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  alg: text("alg"),
  crv: text("crv"),
});

/** A client that registered itself (claude.ai, Claude Code). It holds nothing of the record. */
export const oauthClients = pgTable("oauth_clients", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().unique(),
  clientSecret: text("client_secret"),
  clientDiscoveryId: text("client_discovery_id"),
  disabled: boolean("disabled").default(false),
  skipConsent: boolean("skip_consent"),
  enableEndSession: boolean("enable_end_session"),
  subjectType: text("subject_type"),
  scopes: text("scopes").array(),
  clientCredentialsScopes: text("client_credentials_scopes").array(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  name: text("name"),
  uri: text("uri"),
  icon: text("icon"),
  contacts: text("contacts").array(),
  tos: text("tos"),
  policy: text("policy"),
  softwareId: text("software_id"),
  softwareVersion: text("software_version"),
  softwareStatement: text("software_statement"),
  redirectUris: text("redirect_uris").array().notNull(),
  postLogoutRedirectUris: text("post_logout_redirect_uris").array(),
  backchannelLogoutUri: text("backchannel_logout_uri"),
  backchannelLogoutSessionRequired: boolean("backchannel_logout_session_required"),
  tokenEndpointAuthMethod: text("token_endpoint_auth_method"),
  applicationType: text("application_type"),
  jwks: text("jwks"),
  jwksUri: text("jwks_uri"),
  grantTypes: text("grant_types").array(),
  responseTypes: text("response_types").array(),
  requirePKCE: boolean("require_pkce"),
  dpopBoundAccessTokens: boolean("dpop_bound_access_tokens").default(false),
  referenceId: text("reference_id"),
  metadata: jsonb("metadata"),
}, (t) => [index("oauth_clients_user_idx").on(t.userId)]);

/** The one protected resource: the Worker's `/api/mcp`. */
export const oauthResources = pgTable("oauth_resources", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull().unique(),
  name: text("name").notNull(),
  accessTokenTtl: integer("access_token_ttl"),
  refreshTokenTtl: integer("refresh_token_ttl"),
  signingAlgorithm: text("signing_algorithm"),
  signingKeyId: text("signing_key_id"),
  allowedScopes: text("allowed_scopes").array(),
  customClaims: jsonb("custom_claims"),
  dpopBoundAccessTokensRequired: boolean("dpop_bound_access_tokens_required").default(false),
  disabled: boolean("disabled").default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  policyVersion: integer("policy_version"),
  metadata: jsonb("metadata"),
});

export const oauthClientResources = pgTable("oauth_client_resources", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  resourceId: text("resource_id").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (t) => [
  // Named here: the generated name runs past Postgres's 63 characters and is truncated.
  foreignKey({ name: "oauth_client_resources_resource_fk", columns: [t.resourceId], foreignColumns: [oauthResources.identifier] }).onDelete("cascade"),
  index("oauth_client_resources_client_idx").on(t.clientId),
  index("oauth_client_resources_resource_idx").on(t.resourceId),
]);

export const oauthRefreshTokens = pgTable("oauth_refresh_tokens", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => sessions.id, { onDelete: "set null" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  referenceId: text("reference_id"),
  authorizationCodeId: text("authorization_code_id"),
  resources: text("resources").array(),
  requestedUserInfoClaims: text("requested_user_info_claims").array(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  revoked: timestamp("revoked", { withTimezone: true }),
  rotatedAt: timestamp("rotated_at", { withTimezone: true }),
  rotationReplayResponse: text("rotation_replay_response"),
  rotationReplayExpiresAt: timestamp("rotation_replay_expires_at", { withTimezone: true }),
  authTime: timestamp("auth_time", { withTimezone: true }),
  confirmation: jsonb("confirmation"),
  scopes: text("scopes").array().notNull(),
}, (t) => [
  index("oauth_refresh_tokens_client_idx").on(t.clientId),
  index("oauth_refresh_tokens_session_idx").on(t.sessionId),
  index("oauth_refresh_tokens_user_idx").on(t.userId),
  index("oauth_refresh_tokens_code_idx").on(t.authorizationCodeId),
]);

export const oauthAccessTokens = pgTable("oauth_access_tokens", {
  id: text("id").primaryKey(),
  token: text("token").unique(),
  clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => sessions.id, { onDelete: "set null" }),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  referenceId: text("reference_id"),
  authorizationCodeId: text("authorization_code_id"),
  resources: text("resources").array(),
  requestedUserInfoClaims: text("requested_user_info_claims").array(),
  refreshId: text("refresh_id").references(() => oauthRefreshTokens.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  revoked: timestamp("revoked", { withTimezone: true }),
  confirmation: jsonb("confirmation"),
  scopes: text("scopes").array().notNull(),
}, (t) => [
  index("oauth_access_tokens_client_idx").on(t.clientId),
  index("oauth_access_tokens_session_idx").on(t.sessionId),
  index("oauth_access_tokens_user_idx").on(t.userId),
  index("oauth_access_tokens_code_idx").on(t.authorizationCodeId),
  index("oauth_access_tokens_refresh_idx").on(t.refreshId),
]);

/** What the author allowed a client, on the consent screen. */
export const oauthConsents = pgTable("oauth_consents", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  referenceId: text("reference_id"),
  resources: text("resources").array(),
  requestedUserInfoClaims: text("requested_user_info_claims").array(),
  scopes: text("scopes").array().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (t) => [
  index("oauth_consents_client_idx").on(t.clientId),
  index("oauth_consents_user_idx").on(t.userId),
]);

/** Client assertions already seen, so one cannot be replayed before it expires. */
export const oauthClientAssertions = pgTable("oauth_client_assertions", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/**
 * Better Auth's rate-limit counters, one row per client IP and path. Only
 * client registration is limited (`createAuth`, decision log 2026-12-03); a
 * Worker isolate's memory is not shared, so the count lives here. `last_request`
 * is epoch milliseconds, as Better Auth writes it. Rows past the window are
 * Better Auth's own to delete.
 */
export const rateLimits = pgTable("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ----------------------------------------------------------- the record */

/** 履歴書 identity fields. PII here is readable ONLY by the 履歴書 render spec. */
export const profiles = pgTable("profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  familyNameKanji: text("family_name_kanji").notNull(),
  givenNameKanji: text("given_name_kanji").notNull(),
  familyNameKana: text("family_name_kana").notNull(),
  givenNameKana: text("given_name_kana").notNull(),
  nameLatin: text("name_latin").notNull(),
  /** 生年月日. Age (満N歳) is COMPUTED at generation against the submission date. */
  dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),
  /** 性別 — nullable; optional under the 2024 JIS revision. */
  gender: text("gender"),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  postalCode: text("postal_code").notNull(),
  address: text("address").notNull(),
  addressKana: text("address_kana").notNull(),
  contactSameAsAddress: boolean("contact_same_as_address").notNull().default(true),
  contactPostalCode: text("contact_postal_code"),
  contactAddress: text("contact_address"),
  contactAddressKana: text("contact_address_kana"),
  photo: bytea("photo"),
  desiredRoleNote: text("desired_role_note"),
  /**
   * The English résumé's header (issue #108), each printed only when filled.
   * Not the PII above: `resume_phone` is a second number the author opts into,
   * and the 履歴書 `phone` never stands in for it (`docs/04` §3.2).
   */
  resumeHeadline: text("resume_headline"),
  resumeCity: text("resume_city"),
  resumeCountry: text("resume_country"),
  resumePhone: text("resume_phone"),
  resumeLinkedinUrl: text("resume_linkedin_url"),
  resumeGithubUrl: text("resume_github_url"),
  resumePortfolioUrl: text("resume_portfolio_url"),
  /** The English résumé's page. Not PII, and read by that render alone. */
  paperSize: paperSize("paper_size").notNull().default("a4"),
  ...timestamps,
});

/**
 * The month the author put Home's monthly capture prompt away for (issue
 * #116), day pinned to `01`. Not PII. It holds until that month ends, and on
 * every device, because it is the member's and not the browser's. Its own row
 * and not a profile column, because a member with no profile is asked too.
 */
export const capturePromptDismissals = pgTable("capture_prompt_dismissals", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  dismissedOn: date("dismissed_on", { mode: "string" }).notNull(),
  ...timestamps,
});

export const employers = pgTable("employers", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  nameJa: text("name_ja").notNull(),
  nameLatin: text("name_latin"),
  businessDescription: text("business_description"),
  /**
   * 事業内容 as the 職務経歴書 prints it: one short factual line the author
   * writes and confirms once (issue #177). `business_description` is context
   * for the prompts and is never printed, because a stored description can
   * read as the author's duties or as the company's marketing.
   */
  businessLineJa: text("business_line_ja"),
  /**
   * Clients served while employed here that documents may name, one per line
   * (issue #177). Facts are generalised by default; a client listed here is
   * named instead, because a well-known client is evidence in itself.
   */
  namedClients: text("named_clients"),
  /** e.g. 小売業 — appears on the 履歴書 職歴 line. */
  industryJa: text("industry_ja"),
  /** Where the job was, in English — `Tokyo`. The English résumé's job header carries it. */
  city: text("city"),
  /** 資本金, in YEN — not 万円. Formatted at render time. */
  capitalYen: bigint("capital_yen", { mode: "number" }),
  /** 従業員数 */
  headcount: integer("headcount"),
  employmentType: employmentType("employment_type").notNull(),
  startedOn: date("started_on", { mode: "string" }).notNull(),
  /** null = current employer */
  endedOn: date("ended_on", { mode: "string" }),
  /** 退職理由, e.g. 一身上の都合により */
  leavingReasonJa: text("leaving_reason_ja"),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
}, (t) => [index("employers_user_started_idx").on(t.userId, t.startedOn.desc())]);

export const roles = pgTable("roles", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  employerId: text("employer_id").notNull().references(() => employers.id, { onDelete: "restrict" }),
  titleJa: text("title_ja"),
  titleLatin: text("title_latin"),
  /** 職種 */
  shokushuJa: text("shokushu_ja"),
  startedOn: date("started_on", { mode: "string" }).notNull(),
  endedOn: date("ended_on", { mode: "string" }),
  ...timestamps,
}, (t) => [index("roles_user_employer_idx").on(t.userId, t.employerId)]);

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** NULL = independent project. Load-bearing: the résumé renders PROJECTS separately. */
  employerId: text("employer_id").references(() => employers.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  nameJa: text("name_ja"),
  summary: text("summary"),
  /** The summary a Japanese document writes. Null = none; never translated from `summary` on read. */
  summaryJa: text("summary_ja"),
  startedOn: date("started_on", { mode: "string" }),
  endedOn: date("ended_on", { mode: "string" }),
  /** Per-project override of the "client identity is not named" default. */
  clientIsNamed: boolean("client_is_named").notNull().default(false),
  /**
   * The client's name, and any other spelling of it, one per line (issue
   * #177). While `client_is_named` is false, a document that writes one is
   * refused, whoever wrote it: the rule is a check, not only a prompt line.
   */
  clientNames: text("client_names"),
  ...timestamps,
}, (t) => [index("projects_user_employer_idx").on(t.userId, t.employerId)]);

/* --------------------------------------------------------------- evidence */

/** Source documents NEVER render, export, or appear in any output (PRD §6.1). */
export const sourceDocuments = pgTable("source_documents", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "restrict" }),
  /**
   * Chosen at import and changeable after it. Facts extracted from the document
   * read their employer through it rather than carrying a copy, unless one was
   * set on the fact by hand (`docs/04` §3.12).
   */
  employerId: text("employer_id").references(() => employers.id, { onDelete: "restrict" }),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  ...timestamps,
}, (t) => [index("source_documents_user_idx").on(t.userId)]);

export const sourceDocumentVersions = pgTable("source_document_versions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sourceDocumentId: text("source_document_id").notNull()
    .references(() => sourceDocuments.id, { onDelete: "cascade" }),
  versionNo: integer("version_no").notNull(),
  originalBytes: bytea("original_bytes").notNull(),
  /** Line numbers AND fact quote offsets index into this. */
  extractedText: text("extracted_text").notNull(),
  /**
   * Which parser produced `extracted_text`. A version is NEVER re-extracted in
   * place — a parser upgrade creates a new version with fresh offsets, because
   * stale offsets still resolve to *some* text and fail silently.
   */
  extractorVersion: text("extractor_version").notNull(),
  byteSize: integer("byte_size").notNull(),
  wordCount: integer("word_count").notNull(),
  batchId: text("batch_id"),
  batchOrder: integer("batch_order").notNull().default(0),
  importStatus: importStatus("import_status").notNull().default("queued"),
  /** Populated when failed — PRD §7 requires a stated reason, not an empty success. */
  importError: text("import_error"),
  /** Progress, reported by `GET /api/imports/:id`. Counts only — never content. */
  chunksTotal: integer("chunks_total").notNull().default(0),
  chunksDone: integer("chunks_done").notNull().default(0),
  /**
   * Candidates whose `quote` was not found verbatim in `extracted_text`.
   * A COUNT and never content — the author sees that the guard fired, not what
   * it caught (docs/03 §5, docs/07 §5).
   */
  candidatesDiscarded: integer("candidates_discarded").notNull().default(0),
  /**
   * Candidates dropped because they repeat a fact already in the record (the
   * dedupe hash). A COUNT and never content. It is what lets the finish step
   * tell a re-import of repeats from an extraction that found nothing (docs/06,
   * 2026-09-19).
   */
  candidatesSuppressed: integer("candidates_suppressed").notNull().default(0),
  /**
   * Fraction of the document that changed since the previous version.
   * Null on a first import.
   */
  changedRegionShare: doublePrecision("changed_region_share"),
  importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  ...timestamps,
}, (t) => [
  uniqueIndex("sdv_document_version_uq").on(t.sourceDocumentId, t.versionNo),
  index("sdv_user_idx").on(t.userId),
  /**
   * One document is read at a time, per author (`docs/09` Flow 8, #93). The
   * queue's claim is one conditional UPDATE, and two claims racing each other
   * could both see nobody reading; this index is what lets only one through.
   */
  uniqueIndex("sdv_one_extracting_uq").on(t.userId).where(sql`${t.importStatus} = 'extracting'`),
]);

/**
 * One row per chunk of changed text an import must extract from. The row IS the
 * durable checkpoint: a chunk that succeeded is never re-sent to the model, so a
 * retry resumes at the first failed chunk rather than at chunk 1 (docs/11 §2.7).
 *
 * `start_offset`/`end_offset` index into the version's `extracted_text`. The
 * chunk body is never stored here and never crosses a workflow step boundary —
 * steps pass IDs, never text (docs/03 §5).
 */
export const importChunks = pgTable("import_chunks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sourceDocumentVersionId: text("source_document_version_id").notNull()
    .references(() => sourceDocumentVersions.id, { onDelete: "cascade" }),
  chunkIndex: integer("chunk_index").notNull(),
  startOffset: integer("start_offset").notNull(),
  endOffset: integer("end_offset").notNull(),
  status: chunkStatus("status").notNull().default("pending"),
  /** A reason, never a model response body and never source text. */
  error: text("error"),
  /**
   * What this chunk's extraction call cost, in tokens. Nullable because a
   * version is never re-extracted in place — rows written before this column
   * existed stay null forever, and null means "not recorded", not "free".
   *
   * `cache_read_input_tokens` is the column with a question attached: the
   * extraction system prompt carries a 1-hour cache breakpoint, and across a
   * multi-chunk import every chunk after the first should be reading from it.
   */
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  cacheCreationInputTokens: integer("cache_creation_input_tokens"),
  cacheReadInputTokens: integer("cache_read_input_tokens"),
  ...timestamps,
}, (t) => [
  uniqueIndex("import_chunks_sdv_index_uq").on(t.sourceDocumentVersionId, t.chunkIndex),
  index("import_chunks_user_idx").on(t.userId),
]);

/* ------------------------------------------------------------------ facts */

/**
 * One table holds candidates, accepted and rejected facts. Rejected rows are
 * retained FOREVER — that is what stops a re-import re-proposing them.
 */
export const facts = pgTable("facts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "restrict" }),
  /**
   * Only an employer set on the fact by hand. Extraction never writes one: the
   * fact reads its document's employer, then its project's, through
   * `effectiveEmployerId` — never this column alone (`docs/04` §3.12).
   */
  employerId: text("employer_id").references(() => employers.id, { onDelete: "restrict" }),
  /**
   * When the author last set this fact's employer on its card. Stamped or with
   * `employer_id` not null, the employer is hand set and outlasts any change to
   * the document's; stamped with `employer_id` null, it is a hand-set
   * `No employer` (`docs/04` §3.7).
   */
  employerSetAt: timestamp("employer_set_at", { withTimezone: true }),
  /** Stored PLAINLY. Impact framing is applied at render time, never here. */
  claim: text("claim").notNull(),
  /**
   * The month the work happened, day pinned to `01`. Written only by quick
   * capture (issue #95), where the author says when; an imported fact reads
   * its time from its employer and project and leaves this null.
   */
  occurredOn: date("occurred_on", { mode: "string" }),
  /** Anything a model produces starts Generated. */
  provenance: provenance("provenance").notNull().default("generated"),
  /** Defaults point toward secrecy. */
  disclosure: disclosure("disclosure").notNull().default("private"),
  status: factStatus("status").notNull().default("candidate"),
  sourceDocumentVersionId: text("source_document_version_id")
    .references(() => sourceDocumentVersions.id, { onDelete: "restrict" }),
  /** The VERBATIM supporting span. Verified by exact string match before insert. */
  quote: text("quote"),
  quoteStart: integer("quote_start"),
  quoteEnd: integer("quote_end"),
  lineNumber: integer("line_number"),
  /** sha256(normalise(quote) + '\0' + normalise(claim)) — re-import dedupe. */
  dedupeHash: text("dedupe_hash"),
  technologies: text("technologies").array().notNull().default(sql`'{}'`),
  isClientIdentifying: boolean("is_client_identifying").notNull().default(false),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  /**
   * When the author last set this accepted fact's provenance: stamped by accept
   * and by re-grade, cleared by undo. Null on an accepted fact means the grade
   * is nobody's choice — the 2026-09-04 import's facts, promoted by an agent's
   * default (ADR-0002, `docs/04` §3.7).
   */
  gradedAt: timestamp("graded_at", { withTimezone: true }),
  /**
   * When the importer accepted this fact on its own (issue #57). Null on a fact
   * the author accepted on its card, and on every fact from before automatic
   * acceptance. With `graded_at` null, the provenance is the importer's and the
   * author has not changed it.
   */
  autoAcceptedAt: timestamp("auto_accepted_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("facts_user_status_idx").on(t.userId, t.status),
  index("facts_sdv_status_idx").on(t.sourceDocumentVersionId, t.status),
  uniqueIndex("facts_user_dedupe_uq").on(t.userId, t.dedupeHash)
    .where(sql`${t.dedupeHash} is not null`),
  index("facts_tech_gin_idx").using("gin", t.technologies),
  index("facts_employer_status_idx").on(t.employerId, t.status),
]);

/**
 * One row per reason a fact is on the author's list to check (issue #57). A
 * flag never removes a fact from the record and never rejects one: the fact is
 * kept, and the flag says why it is worth a look.
 *
 * `reason` is short and always present. `explanation` is the longer, plain
 * account the author asks for with `Explain this`; it is written by one model
 * call when the button is pressed, and stored so that asking twice costs once.
 */
export const factFlags = pgTable("fact_flags", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  factId: text("fact_id").notNull().references(() => facts.id, { onDelete: "cascade" }),
  kind: factFlagKind("kind").notNull(),
  reason: text("reason").notNull(),
  explanation: text("explanation"),
  /** What the explanation cost, in tokens. Null until one is asked for. */
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  cacheCreationInputTokens: integer("cache_creation_input_tokens"),
  cacheReadInputTokens: integer("cache_read_input_tokens"),
  /** Null while the flag is on the list. */
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  systemSettledAt: timestamp("system_settled_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("fact_flags_fact_kind_uq").on(t.factId, t.kind),
  index("fact_flags_user_checked_idx").on(t.userId, t.checkedAt),
]);

/**
 * Every model call the app makes with the deployment's key, one row each, for
 * Account's usage view (issue #220). Written by `metered()` around the model
 * seam, so a function added to the seam is recorded without a call site
 * remembering to. Counts and a kind only: never a prompt, a claim or a text.
 * The per-row token columns on `import_chunks`, `render_proposals` and
 * `fact_flags` stay what they were; this is the one place that sums them all.
 */
export const modelCallKind = pgEnum("model_call_kind", [
  "import",
  "document",
  "sort",
  "explain",
  "read_posting",
  "capture",
]);
export const modelCalls = pgTable("model_calls", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: modelCallKind("kind").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  cacheCreationInputTokens: integer("cache_creation_input_tokens").notNull(),
  cacheReadInputTokens: integer("cache_read_input_tokens").notNull(),
  calledAt: timestamp("called_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("model_calls_user_called_idx").on(t.userId, t.calledAt)]);

/* ------------------------------------------------ education & credentials */

/** 履歴書 学歴 rows derive from this — TWO rows per record, 入学 and 卒業/修了/中退. */
export const educations = pgTable("educations", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  institution: text("institution").notNull(),
  institutionJa: text("institution_ja"),
  /** 学部・学科 — appears on the 履歴書 closing line. */
  faculty: text("faculty"),
  /**
   * The country of a school outside Japan, in Japanese (米国, オーストラリア).
   * Null for a school in Japan. A Japanese reader places a 学歴 row by its
   * country and its school type, and a Latin name gives neither (issue #177).
   */
  countryJa: text("country_ja"),
  degree: text("degree"),
  fieldOfStudy: text("field_of_study"),
  /**
   * Nullable, because a 学歴 row the author records only as a graduation month
   * has no honest entry month. Making this `notNull` did not force the value to
   * be found — it forced the row out of the record entirely, and a 履歴書 built
   * from it was short a line the hand-maintained one has (`docs/06`, 2026-09-06).
   * A row still needs one date: the rule is enforced in `credentials.ts`.
   */
  startedOn: date("started_on", { mode: "string" }),
  /** null only when outcome = 'expected'. */
  endedOn: date("ended_on", { mode: "string" }),
  /**
   * NOT decoration. 履歴書 convention requires a withdrawal to read 中退, not 卒業.
   * Rendering it wrong is a misrepresentation, not a formatting slip.
   */
  outcome: educationOutcome("outcome").notNull(),
  /**
   * Nullable in the database, required by `credentials.ts` on every row the API
   * accepts — the same split `startedOn` uses, and for the same reason: a
   * migration cannot classify a row that already exists, and inferring the rung
   * from the institution name is the exact failure this column ends.
   *
   * A row that reaches a render with no level stated is PRINTED, never dropped.
   * Losing a real education to a missing classification is the worse failure.
   */
  level: educationLevel("level"),
  ...timestamps,
}, (t) => [index("educations_user_started_idx").on(t.userId, t.startedOn)]);

export const certifications = pgTable("certifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  nameJa: text("name_ja"),
  issuingOrganization: text("issuing_organization").notNull(),
  issuedOn: date("issued_on", { mode: "string" }),
  expiresOn: date("expires_on", { mode: "string" }),
  kind: certificationKind("kind").notNull(),
  /** Not rendered in v1 — for the author's own reference at renewal. */
  credentialId: text("credential_id"),
  credentialUrl: text("credential_url"),
  /** Feeds the SAME skill-candidate pool as facts.technologies. */
  technologies: text("technologies").array().notNull().default(sql`'{}'`),
  ...timestamps,
}, (t) => [
  index("certifications_user_issued_idx").on(t.userId, t.issuedOn),
  index("certifications_expiry_idx").on(t.userId, t.expiresOn)
    .where(sql`${t.expiresOn} is not null`),
]);

/**
 * The author's explanation of a gap in 学歴・職歴 (issue #117, review §5 G2):
 * the ※ row the 履歴書 prints under the 退社 line, 「※2020年2月〜2020年6月　
 * 資格取得のため学習」. Record, not a fact: it is the author's own words about
 * their own chronology, printed as typed.
 *
 * Keyed by the months it explains, not by the row above it, because a gap is a
 * stretch of the chronology and may follow a job or a school. It explains the
 * gap whose first and last uncovered months are exactly `from_on` and `to_on`;
 * a note whose gap has moved or closed is kept, shown on the career timeline,
 * and printed nowhere (`src/render/rirekisho.ts`).
 */
export const careerGapNotes = pgTable("career_gap_notes", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** The first uncovered month. Month precision. */
  fromOn: date("from_on", { mode: "string" }).notNull(),
  /** The last uncovered month. Month precision. */
  toOn: date("to_on", { mode: "string" }).notNull(),
  text: text("text").notNull(),
  ...timestamps,
}, (t) => [
  // One explanation a gap: writing another for the same months replaces it.
  uniqueIndex("career_gap_notes_user_months_uq").on(t.userId, t.fromOn, t.toOn),
  check("career_gap_notes_months_ck", sql`${t.fromOn} <= ${t.toOn}`),
]);

/* ---------------------------------------------------------------- renders */

export const renders = pgTable("renders", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: renderKind("kind").notNull(),
  /**
   * Set on a tailored résumé and null on a main document (issue #57). A
   * tailored résumé is a render of its own, with its own proposals and
   * versions, generated from the same facts with this text beside them. The
   * text is the author's paste of a job posting: it is never a source of
   * facts, and it is never logged.
   */
  jobDescription: text("job_description"),
  /** The author's name for a tailored résumé. Null on a main document. */
  label: text("label"),
  /**
   * The application a tailored résumé belongs to (issue #70). Null on a main
   * document. `job_description` stays written beside it, because that column
   * is what keeps a tailored résumé out of the one-per-kind index below.
   */
  applicationId: text("application_id").references(() => applications.id, { onDelete: "set null" }),
  /** null = NEVER GENERATED, which is distinct from generated-and-unchanged. */
  currentVersionId: text("current_version_id"),
  staleSinceFactCount: integer("stale_since_fact_count"),
  ...timestamps,
}, (t) => [
  // One main document per kind. A tailored résumé is outside it: there may be
  // any number of those.
  uniqueIndex("renders_user_kind_uq").on(t.userId, t.kind).where(sql`${t.jobDescription} is null`),
  // An application holds at most one tailored document of each kind: a résumé
  // (issue #71) and a 履歴書 (`docs/06`, 2026-10-26). Two requests making one
  // at once would both insert; this lets one through.
  uniqueIndex("renders_application_uq").on(t.applicationId, t.kind).where(sql`${t.applicationId} is not null`),
]);

/** Accepted versions. NEVER deleted. */
export const renderVersions = pgTable("render_versions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  renderId: text("render_id").notNull().references(() => renders.id, { onDelete: "cascade" }),
  versionNo: integer("version_no").notNull(),
  /** RenderContent — sections → blocks → factIds. jsonb, because the diff reads structure. */
  content: jsonb("content").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
  /**
   * The version this one was made from. Null only for a version accepted from
   * a proposal, which is made from a record rather than from another version.
   * Restoring and editing both create a NEW version rather than erasing one
   * (S14, S16), and both point back here.
   */
  sourceVersionId: text("source_version_id"),
  /**
   * How this version came to exist. Three writers, one column: a proposal
   * accepted, an older version restored, a version edited by hand. Without it
   * the never-delete rule is only inferable — a history where every row looks
   * the same cannot say which rows the author typed.
   */
  origin: versionOrigin("origin").notNull().default("accepted"),
  /**
   * The count of facts a document may use (accepted, neither Private nor
   * Generated; `docs/06`, 2026-10-05) at the moment this row was created,
   * written by all three writers alike (`docs/06`, 2026-09-12).
   *
   * It exists so a RESTORE can move the render's `stale_since_fact_count` back
   * to the era the restored content was generated from — a document restored to
   * an August version is usually stale in September, and nothing else stored
   * the number needed to say so. Rows created before migration 0008 carry a
   * one-time backfill derived from `facts.resolved_at`, which is approximate;
   * the migration and the decision log both say so.
   */
  factCountAt: integer("fact_count_at").notNull(),
  /**
   * The ids of the facts a document could use when this content was generated,
   * which is what staleness compares with the facts it may use now: a count can
   * come back to what it was while the set does not (`docs/06`, 2026-10-08,
   * issue #62). An accepted version takes its proposal's; an edit and a restore
   * carry their source's forward, because the column describes the content.
   *
   * Null on a version made before migration 0014, and on any version carrying
   * such a version's content. Nothing recorded the set then and it cannot be
   * rebuilt, so those are judged by `fact_count_at` as before.
   */
  usableFactIds: text("usable_fact_ids").array(),
  ...timestamps,
}, (t) => [
  uniqueIndex("render_versions_render_no_uq").on(t.renderId, t.versionNo),
  index("render_versions_user_idx").on(t.userId),
]);

/** Pending and dismissed proposals. Retained, but NOT versions. */
export const renderProposals = pgTable("render_proposals", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  renderId: text("render_id").notNull().references(() => renders.id, { onDelete: "cascade" }),
  /** `{ sections: [] }` until generation lands. See `generation_status`. */
  content: jsonb("content").notNull(),
  status: proposalStatus("status").notNull().default("pending"),
  /**
   * The proposal row exists from the moment generation starts, because
   * `POST /api/renders/:kind/generate` returns 202 with a resource to poll.
   * This column is what the poll reads.
   */
  generationStatus: generationStatus("generation_status").notNull().default("generating"),
  /**
   * Who wrote it: `generated` by the app's own model call, `mcp` by Claude
   * through `save_render` (local or the claude.ai connector). The review says
   * so; nothing decides on it. Rows before migration 0040 read `generated`,
   * including the few saved over MCP between #178 and it (`docs/06`, 2026-12-03).
   */
  origin: proposalOrigin("origin").notNull().default("generated"),
  /**
   * A stated reason, populated when `failed`. A failure NEVER destroys or
   * mutates a stored version — the current version stays byte-identical and
   * readable, and the author retries.
   */
  generationError: text("generation_error"),
  /** What the generation call cost, in tokens. Null until it completes. */
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  cacheCreationInputTokens: integer("cache_creation_input_tokens"),
  cacheReadInputTokens: integer("cache_read_input_tokens"),
  basedOnVersionId: text("based_on_version_id"),
  reason: text("reason"),
  /**
   * The ids of the facts a document could use when generation read the record,
   * which is before the author accepts it. The version takes them on accept
   * (`render_versions.usable_fact_ids`). Null before migration 0014.
   */
  usableFactIds: text("usable_fact_ids").array(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("render_proposals_render_status_idx").on(t.renderId, t.status),
  // One waiting proposal per render. Generate reads before it inserts, and two
  // requests can both pass the read; this lets one through. A failed proposal
  // is outside it, because a failure holds nothing and must not block a retry
  // (`docs/06`, 2026-09-16). Every update moves a row OUT of this set; only
  // generate's insert moves one in.
  uniqueIndex("render_proposals_one_waiting_uq")
    .on(t.renderId)
    .where(sql`${t.status} = 'pending' and ${t.generationStatus} <> 'failed'`),
]);

/* ----------------------------------------------------------- applications */

/**
 * One job the author is looking at or has applied for (issue #70). NEVER
 * deleted: one added by mistake is withdrawn.
 *
 * Where it stands is two columns: the step it is at, and how it closed if it
 * did. A closed application keeps its step, so reopening it returns it there.
 * Gone quiet and the "how long since" figures are worked out on read and are
 * stored nowhere: the figures from the dates in `application_steps`, and gone
 * quiet from `last_activity_at`.
 */
export const applications = pgTable("applications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  company: text("company").notNull(),
  /** Empty only on an application carried over from a tailored résumé, until the author fills it in. */
  position: text("position").notNull(),
  postingUrl: text("posting_url"),
  /**
   * The posting as the author pasted it. Somebody else's text: never a source
   * of facts, never logged, and absent from the listing.
   */
  jobDescription: text("job_description").notNull(),
  requirements: text("requirements").array().notNull().default(sql`'{}'`),
  /**
   * The author's own reason for applying, and their own request for the
   * 本人希望欄, for a tailored 履歴書 (`docs/06`, 2026-10-26). Optional: with
   * none, the model drafts both from the posting and the record, for the
   * author to confirm. Their words, never facts, never logged; editing either
   * is not activity, as correcting the position is not.
   */
  motivationNote: text("motivation_note"),
  kibouNote: text("kibou_note"),
  currentStep: applicationStatus("current_step").notNull().default("not_applied"),
  closedAs: applicationStatus("closed_as"),
  /**
   * When the author last changed its status or noted an interview. A date corrected,
   * document made, attached or
   * sent is not activity (2026-11-02). The list is ordered by it and gone quiet is counted from it, so a
   * step entered late with an old date does not read as weeks of silence
   * (decided in the review of issue #69). Correcting the company or the
   * position is not activity and leaves it alone, which is why this is not
   * `updated_at`.
   */
  lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
  ...timestamps,
}, (t) => [
  index("applications_user_idx").on(t.userId),
  check("applications_current_step_ck", sql`${t.currentStep} not in ('rejected', 'withdrawn')`),
  check("applications_closed_as_ck", sql`${t.closedAs} in ('rejected', 'withdrawn')`),
  check("applications_motivation_note_ck", sql`char_length(${t.motivationNote}) <= 400`),
  check("applications_kibou_note_ck", sql`char_length(${t.kibouNote}) <= 400`),
]);

/**
 * The date of each status an application has reached (issue #70).
 *
 * One live row per status that has a date: the day the job was added under
 * `not_applied`, a row per step reached, and the day it closed. A step passed
 * over has no row. A change never updates or deletes a row: it sets
 * `superseded_at` on the row it replaces and inserts the new one, so a
 * corrected date, a step moved back from and an undone change all stay on
 * record.
 */
export const applicationSteps = pgTable("application_steps", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  status: applicationStatus("status").notNull(),
  /**
   * DAY PRECISION, which only this column and `interviews.happened_on` are.
   * "16 days since the first interview" needs days. The month rule is about
   * the career record, and this is not part of it; nothing here reaches a render.
   */
  happenedOn: date("happened_on", { mode: "string" }).notNull(),
  supersededAt: timestamp("superseded_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  // Two requests changing one application at once would both insert. This lets
  // one through, and the other is told to reload.
  uniqueIndex("application_steps_live_uq").on(t.applicationId, t.status).where(sql`${t.supersededAt} is null`),
  index("application_steps_user_idx").on(t.userId).where(sql`${t.supersededAt} is null`),
]);

/**
 * The author's note of one real interview (issue #72): the day, the round, who
 * it was with and how it went. Its questions are rows of their own.
 *
 * Written by hand and read by no model. `who` and `how_it_went` name other
 * people and what they said: never logged, like the job description.
 *
 * An entry can be corrected, in place, and deleted (issue #81). Deleting sets
 * `removed_at` and keeps the row.
 */
export const interviews = pgTable("interviews", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  /** DAY PRECISION, like `application_steps.happened_on`, and for the same reason. */
  happenedOn: date("happened_on", { mode: "string" }).notNull(),
  round: interviewRound("round").notNull(),
  /** Names or roles, as the author typed them. Empty when not given. */
  who: text("who").notNull().default(""),
  /** Empty only when the entry has at least one question. */
  howItWent: text("how_it_went").notNull().default(""),
  /**
   * When the author deleted the entry (issue #81). Null while it is there.
   * The row and its questions stay, as everything but a recording does, and
   * no read behind a page returns it.
   */
  removedAt: timestamp("removed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [index("interviews_application_idx").on(t.userId, t.applicationId)]);

/**
 * One question asked at an interview, in the order the author gave them
 * (issue #72). A row and not a list in a column, so a question has an id of
 * its own if a hand-off ever needs one.
 */
export const interviewQuestions = pgTable("interview_questions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  interviewId: text("interview_id").notNull().references(() => interviews.id, { onDelete: "cascade" }),
  /** From 0, with no gaps: the place of the question in its interview. */
  position: integer("position").notNull(),
  text: text("text").notNull(),
  removedAt: timestamp("removed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("interview_questions_order_uq").on(t.interviewId, t.position).where(sql`${t.removedAt} is null`),
  index("interview_questions_user_idx").on(t.userId),
]);

/**
 * A recording of an interview, on its entry: a link to one kept elsewhere
 * (issue #74), or an audio file uploaded to R2 (#76). Of a link only the link
 * is held, and nothing here fetches it. Of an upload the row holds what the
 * page shows; the file is the object `recordingObjectKey(user_id, id)` in the
 * `RECORDINGS` bucket, and the row is written only once that object exists.
 *
 * THE ONE ROW THE AUTHOR CAN REMOVE (decision log, 2026-10-11). Removing does
 * not delete the row: it sets `removed_at` and empties `url` and `label`, and
 * of an upload deletes the file and empties what described it, so the
 * recording is gone for good and the entry can still say that one was removed
 * and when. The checks hold them together.
 *
 * `url`, `label` and `file_name` are the author's words about a call with
 * other people: never logged, like the entry they hang from.
 */
export const interviewRecordings = pgTable("interview_recordings", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  interviewId: text("interview_id").notNull().references(() => interviews.id, { onDelete: "cascade" }),
  kind: recordingKind("kind").notNull(),
  /** `http` or `https`. Null once removed, and only then. */
  url: text("url"),
  /** What it is, in a few words. Empty when not given, and once removed. */
  label: text("label").notNull().default(""),
  /** An upload's name as the author's file had it. Null for a link, and once removed. */
  fileName: text("file_name"),
  /** An upload's size in bytes, at most `RECORDING_MAX_BYTES`. Null for a link, and once removed. */
  byteSize: integer("byte_size"),
  /** The type the server recognised from the file's first bytes, never the one the browser claimed. */
  contentType: text("content_type"),
  /** How long it plays, as the browser read it before uploading. Null when it could not, and once removed. */
  durationSeconds: integer("duration_seconds"),
  removedAt: timestamp("removed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("interview_recordings_interview_idx").on(t.userId, t.interviewId),
  check("interview_recordings_link_ck", sql`${t.kind} <> 'link' or (${t.url} is null) = (${t.removedAt} is not null)`),
  check("interview_recordings_removed_ck", sql`${t.removedAt} is null or ${t.label} = ''`),
  // Compared as text: a value added to an enum cannot be used in the
  // transaction that adds it, and the migration adding `upload` adds these.
  check("interview_recordings_link_fields_ck", sql`${t.kind}::text <> 'link' or (${t.fileName} is null and ${t.byteSize} is null and ${t.contentType} is null and ${t.durationSeconds} is null)`),
  check(
    "interview_recordings_upload_ck",
    sql`${t.kind}::text <> 'upload' or (${t.url} is null and (${t.fileName} is null) = (${t.removedAt} is not null) and (${t.byteSize} is null) = (${t.removedAt} is not null) and (${t.contentType} is null) = (${t.removedAt} is not null) and (${t.removedAt} is null or ${t.durationSeconds} is null))`,
  ),
]);

/**
 * The documents an application is using (issue #71): its tailored résumé, and
 * any of the main résumé, 履歴書 and 職務経歴書 beside it.
 *
 * A row is a pointer to a document, never a copy of one: what was sent is in
 * `application_sent_copies`. Taking a document off sets `removed_at` and
 * deletes nothing, so the same document can be put back.
 */
export const applicationDocuments = pgTable("application_documents", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  renderId: text("render_id").notNull().references(() => renders.id, { onDelete: "cascade" }),
  removedAt: timestamp("removed_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("application_documents_live_uq").on(t.applicationId, t.renderId).where(sql`${t.removedAt} is null`),
  index("application_documents_user_idx").on(t.userId).where(sql`${t.removedAt} is null`),
]);

/**
 * A document as it was sent (issue #71; decision log, 2026-10-11).
 *
 * THE FILE, not a pointer to a version. A document's name and contact lines
 * are put on at download, and a 履歴書's three tables are filled from the record
 * at download, so a version read back months later would carry that day's
 * address and that day's tables. `file` is the `.docx` as it was generated the
 * day it was sent, and `page` is what the screen shows of it, taken at the same
 * moment. Neither is ever written again.
 *
 * Two things do touch a row, both the owner correcting the move that froze it.
 * `sent_on` follows a correction of the date that move saved, for as long as
 * `frozen_step_id` names the live row holding that date. Undo of the move sets
 * `undone_at`, and a copy with it set is read by nothing.
 *
 * `title` and `version_no` are kept as they were: the company may be renamed
 * and the document will move on.
 */
export const applicationSentCopies = pgTable("application_sent_copies", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  /** Which document this is a copy of. `latest` is per document. */
  renderId: text("render_id").notNull().references(() => renders.id, { onDelete: "cascade" }),
  renderVersionId: text("render_version_id").notNull().references(() => renderVersions.id, { onDelete: "cascade" }),
  kind: renderKind("kind").notNull(),
  title: text("title").notNull(),
  versionNo: integer("version_no").notNull(),
  filename: text("filename").notNull(),
  file: bytea("file").notNull(),
  page: jsonb("page").notNull(),
  /** DAY PRECISION, as an application step's date is, and for the same reason. */
  sentOn: date("sent_on", { mode: "string" }).notNull(),
  /** Orders copies. The sent date can be corrected and does not. */
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  /** The step row whose date the freezing move saved. Null on a copy recorded by hand. */
  frozenStepId: text("frozen_step_id").references(() => applicationSteps.id, { onDelete: "set null" }),
  undoneAt: timestamp("undone_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("application_sent_copies_application_idx").on(t.applicationId).where(sql`${t.undoneAt} is null`),
  index("application_sent_copies_user_idx").on(t.userId).where(sql`${t.undoneAt} is null`),
]);

/* ------------------------------------------------------------- M2 tables */

export const skillCurations = pgTable("skill_curations", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  skillName: text("skill_name").notNull(),
  groupName: text("group_name"),
  /** The group's name in a Japanese document, repeated on every row of the group as `group_name` is. */
  groupNameJa: text("group_name_ja"),
  sortOrder: integer("sort_order").notNull().default(0),
  /** A curated skill in no fact is FLAGGED, never removed (S9). */
  isStale: boolean("is_stale").notNull().default(false),
  ...timestamps,
}, (t) => [uniqueIndex("skill_curations_user_skill_uq").on(t.userId, t.skillName)]);

export const renderInclusions = pgTable("render_inclusions", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  kind: renderKind("kind").notNull(),
  /** Absence of a row means INCLUDED. 履歴書 defaults to everything (S13). */
  included: boolean("included").notNull().default(true),
  ...timestamps,
}, (t) => [primaryKey({ columns: [t.userId, t.entityType, t.entityId, t.kind] })]);
