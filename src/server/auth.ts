/**
 * Better Auth, Google OIDC, and the allowlist (`docs/08-auth-and-permissions.md`).
 *
 * There are no passwords in this system, no password reset, and no email
 * verification — Google has already verified it.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { jwt } from "better-auth/plugins";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { mcp } from "@better-auth/mcp";
import { and, eq, isNull, lt, notExists } from "drizzle-orm";
import type { Db } from "./db/client";
import * as schema from "./db/schema";
import type { Bindings, SessionUser } from "./env";

/**
 * EXACTLY THREE SCOPES, AND NEVER MORE.
 *
 * `openid email profile` — you are signed in, your email address, your name and
 * picture. Never `gmail.*`, `drive.*`, `calendar.*` or any other Google API
 * scope: nothing in this product reads your mail, your files or your calendar,
 * and an over-scoped OAuth client turns a stolen session into a mailbox
 * compromise. This is a RELEASE BLOCKER, not a hardening task, and a future
 * feature that appears to need more is a decision-log entry and a re-consent,
 * not a config tweak.
 */
export const GOOGLE_SCOPES = ["openid", "email", "profile"] as const;

/**
 * Sign-up is invite-only permanently, not open registration held back
 * (`docs/08` §2). The allowlist is the degenerate case of the invite list,
 * which is why moving between them is a schema change at ONE enforcement point.
 */
export function isAllowedEmail(allowlist: string, email: string): boolean {
  const normalised = email.trim().toLowerCase();
  if (normalised === "") return false;
  return allowlist
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalised);
}

/**
 * The claude.ai connector's protected resource (`docs/specs/mcp-spike.md`).
 * Access tokens are audience-bound to it, and it is published in the RFC 9728
 * metadata exactly as Claude compares it, so it is the Worker's own origin.
 */
export const mcpResource = (env: Pick<Bindings, "BETTER_AUTH_URL">) => `${new URL(env.BETTER_AUTH_URL).origin}/api/mcp`;

/**
 * The one scope the connector grants: the author's record, read and written
 * through the MCP tools. The identity scopes are the provider's own, and say
 * nothing to Google: the Google client still asks for `GOOGLE_SCOPES` alone.
 */
export const MCP_SCOPE = "record";

/**
 * The only callbacks a registered client may name: claude.ai's, and the
 * claude.com one Anthropic says it may move to. Registration is open, so
 * without this anyone could register a client called "Claude" with their own
 * redirect and phish one click on Allow into a token for the record.
 */
export const CONNECTOR_REDIRECTS: ReadonlySet<string> = new Set([
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
]);

const REGISTER_PATH = "/oauth2/register";

/**
 * Registrations one client IP may make in an hour. Registration is open and
 * claude.ai registers a new client on every connect, so without a limit a loop
 * of POSTs grows `oauth_clients` without bound. Five covers a few connect
 * attempts in a row; a refused one gets `429` and `X-Retry-After`.
 */
export const REGISTRATIONS_PER_HOUR = 5;

/** How long an unused registration is kept: long enough for any sign-in and consent to finish. */
export const UNUSED_CLIENT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes the clients nothing is using: registered without a signed-in user,
 * more than a day ago, and holding neither a consent nor a refresh token — a
 * registration nobody allowed, or a connection the author ended (decision log
 * 2026-12-03). claude.ai registers afresh on each connect, so a deleted client
 * is never one it comes back to. Only OAuth client rows go: the record is not
 * touched, and the cascade takes nothing a live connection holds.
 */
export async function pruneUnusedClients(db: Db, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - UNUSED_CLIENT_TTL_MS);
  const { oauthClients, oauthConsents, oauthRefreshTokens } = schema;
  const pruned = await db
    .delete(oauthClients)
    .where(
      and(
        isNull(oauthClients.userId),
        lt(oauthClients.createdAt, cutoff),
        notExists(db.select({ id: oauthConsents.id }).from(oauthConsents).where(eq(oauthConsents.clientId, oauthClients.clientId))),
        notExists(db.select({ id: oauthRefreshTokens.id }).from(oauthRefreshTokens).where(eq(oauthRefreshTokens.clientId, oauthClients.clientId))),
      ),
    )
    .returning({ clientId: oauthClients.clientId });
  return pruned.length;
}

/**
 * Before a registration: refuses one naming any redirect outside
 * `CONNECTOR_REDIRECTS`, then clears out unused clients. Pruning here rather
 * than on a schedule runs it only when the table is about to grow, and the rate
 * limit caps how often that is.
 */
const guardRegistration = (db: Db) =>
  createAuthMiddleware(async (ctx) => {
    if (ctx.path !== REGISTER_PATH) return;
    const uris: unknown = (ctx.body as { redirect_uris?: unknown } | undefined)?.redirect_uris;
    const allowed = Array.isArray(uris) && uris.length > 0 && uris.every((uri) => typeof uri === "string" && CONNECTOR_REDIRECTS.has(uri));
    if (!allowed) {
      throw new APIError("BAD_REQUEST", {
        error: "invalid_redirect_uri",
        error_description: "This deployment connects to Claude only.",
      });
    }
    const pruned = await pruneUnusedClients(db);
    if (pruned > 0) console.log(JSON.stringify({ event: "oauth_clients_pruned", count: pruned }));
  });

export function createAuth(env: Bindings, db: Db) {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    // The table names below MUST mirror src/server/db/schema.ts. Better Auth's
    // defaults are singular with camelCase columns; without these overrides the
    // auth tables become the only ones in the database following different
    // conventions (`docs/04` §3.1).
    user: {
      modelName: "users",
      /**
       * The allowlist gate. `validateUserInfo` is used rather than
       * `databaseHooks.user.create.before` because it fires before ACCOUNT
       * LINKING as well as before user creation — so a rejected identity
       * leaves NO `users` row at all, not even a linked one.
       */
      validateUserInfo: ({ user }: { user: { email?: string | null } }) =>
        isAllowedEmail(env.ALLOWED_SIGNUP_EMAILS, user.email ?? "")
          ? undefined
          : {
              error: "email_not_allowed",
              errorDescription: "This deployment accepts one account.",
            },
    },
    session: { modelName: "sessions" },
    account: { modelName: "accounts" },
    verification: { modelName: "verifications" },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        scope: [...GOOGLE_SCOPES],
      },
    },
    emailAndPassword: { enabled: false },
    hooks: { before: guardRegistration(db) },
    /**
     * Client registration is the only path counted. Better Auth switches its
     * limiter on by default only where `NODE_ENV` is `production`, which a Worker
     * never sets, and counts in memory, which Worker isolates do not share; so it
     * is switched on here, counting in the database. Every other path stays as
     * it was, uncounted: each counted request is a database write.
     * `cf-connecting-ip` is the address Cloudflare saw, which a client cannot set.
     */
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "rateLimits",
      customRules: {
        [REGISTER_PATH]: { window: 60 * 60, max: REGISTRATIONS_PER_HOUR },
        "/**": false,
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    plugins: [
      // Signs the connector's access tokens; the keys live in `jwks`.
      jwt({ schema: { jwks: { modelName: "jwks" } } }),
      mcp({
        resource: mcpResource(env),
        // The SPA shows the sign-in screen on `/` for a signed-out visitor, and
        // passes the signed query back as `oauth_query` so the provider resumes.
        loginPage: "/",
        consentPage: "/consent",
        scopes: ["openid", "profile", "email", "offline_access", MCP_SCOPE],
        // claude.ai registers itself (RFC 7591), and only with its own callback
        // (`guardRegistration`). A registered client holds nothing: a token
        // still needs an allowlisted author's sign-in and consent.
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        schema: {
          oauthClient: { modelName: "oauthClients" },
          oauthResource: { modelName: "oauthResources" },
          oauthClientResource: { modelName: "oauthClientResources" },
          oauthRefreshToken: { modelName: "oauthRefreshTokens" },
          oauthAccessToken: { modelName: "oauthAccessTokens" },
          oauthConsent: { modelName: "oauthConsents" },
          oauthClientAssertion: { modelName: "oauthClientAssertions" },
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/**
 * How a request becomes a user.
 *
 * A seam, because the tests that matter here assert OUR middleware and OUR
 * allowlist — Better Auth's own session implementation is a maintained
 * library's behaviour and is deliberately not retested (`docs/11` §4).
 */
export type SessionResolver = (request: Request, env: Bindings, db: Db) => Promise<SessionUser | null>;

export const betterAuthSessions: SessionResolver = async (request, env, db) => {
  const auth = createAuth(env, db);
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    email: session.user.email ?? "",
    name: session.user.name ?? "",
  };
};
