/**
 * The Hono application.
 *
 * Deny-by-default: the session middleware covers EVERY route except the auth
 * callbacks. A route added without thinking about auth fails closed, and the
 * route-enumeration test reads the project's own registry to prove it
 * (`docs/08-auth-and-permissions.md` §4).
 */
import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import { ApiError, errorResponse } from "./http/errors";
import { isBearerPath, isPublicPath } from "./http/registry";
import { createDb } from "./db/client";
import { betterAuthSessions, isAllowedEmail, type SessionResolver } from "./auth";
import { createModelSeam } from "~/model";
import { metered } from "~/model/metered";
import { recordModelCalls } from "./services/model-calls";
import type { ModelSeam } from "~/model";
import type { AppEnv } from "./env";

import { registerAuthRoutes } from "./routes/auth";
import { registerProfileRoutes } from "./routes/profile";
import { registerRecordRoutes } from "./routes/record";
import { registerCredentialRoutes } from "./routes/credentials";
import { registerInclusionRoutes } from "./routes/inclusions";
import { registerSkillRoutes } from "./routes/skills";
import { registerImportRoutes } from "./routes/imports";
import { registerFactRoutes } from "./routes/facts";
import { registerFlagRoutes } from "./routes/flags";
import { registerMasterRoutes } from "./routes/master";
import { registerCareerTimelineRoutes } from "./routes/career-timeline";
import { registerRenderRoutes } from "./routes/renders";
import { registerApplicationRoutes } from "./routes/applications";
import { registerInterviewRoutes } from "./routes/interviews";
import { registerRecordingRoutes } from "./routes/recordings";
import { registerApplicationDocumentRoutes } from "./routes/application-documents";
import { registerOverviewRoutes } from "./routes/overview";
import { registerCaptureRoutes } from "./routes/capture";
import { registerMcpRoutes } from "./routes/mcp";
import { registerConnectionRoutes } from "./routes/connections";
import { registerUsageRoutes } from "./routes/usage";

export interface AppOptions {
  /** Overridden in tests. No test ever calls a real model (`docs/11` §1). */
  model?: (env: AppEnv["Bindings"]) => ModelSeam;
  /** Overridden in tests; production resolves through Better Auth. */
  sessions?: SessionResolver;
}

export function createApp(options: AppOptions = {}) {
  const app = new Hono<AppEnv>();
  const resolveSession = options.sessions ?? betterAuthSessions;
  const modelFor = options.model ?? createModelSeam;

  app.use("*", async (c, next) => {
    const db = createDb(c.env.DATABASE_URL);
    c.set("db", db);
    // Every call counted for the signed-in author, read when the call reports (#220).
    c.set("model", metered(modelFor(c.env), recordModelCalls(db, () => c.get("user")?.id)));
    await next();
  });

  app.use("*", denyByDefault(resolveSession));

  app.onError((err, c) => errorResponse(c, err));
  app.notFound((c) => errorResponse(c, new ApiError("not_found", "That endpoint does not exist.")));

  // Registration order matters only where a literal path sits under a wildcard:
  // /api/auth/session is registered before the Better Auth catch-all.
  registerAuthRoutes(app, resolveSession);
  registerProfileRoutes(app);
  registerRecordRoutes(app);
  registerCredentialRoutes(app);
  registerInclusionRoutes(app);
  registerSkillRoutes(app);
  registerImportRoutes(app);
  registerFactRoutes(app);
  registerFlagRoutes(app);
  registerMasterRoutes(app);
  registerCareerTimelineRoutes(app);
  registerRenderRoutes(app);
  registerApplicationRoutes(app);
  registerInterviewRoutes(app);
  registerRecordingRoutes(app);
  registerApplicationDocumentRoutes(app);
  registerOverviewRoutes(app);
  registerCaptureRoutes(app);
  registerConnectionRoutes(app);
  registerUsageRoutes(app);
  registerMcpRoutes(app);

  return app;
}

/**
 * Requires a valid session on every route whose path is not on the exemption
 * list — which is the auth callbacks and nothing else. The connector's route
 * is let through to its own access-token check (`routes/mcp.ts`).
 */
function denyByDefault(resolveSession: SessionResolver): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const path = new URL(c.req.url).pathname;
    if (isPublicPath(path)) return next();
    // The connector's route checks its own bearer token, the allowlist with it.
    if (isBearerPath(path)) return next();

    const user = await resolveSession(c.req.raw, c.env, c.get("db"));
    if (!user) throw new ApiError("unauthenticated", "Sign in to continue.");

    // Defence in depth against an allowlist that shrinks while a session is
    // still alive. The only 403 in the API (`docs/07` §3).
    if (!isAllowedEmail(c.env.ALLOWED_SIGNUP_EMAILS, user.email)) {
      throw new ApiError("forbidden", "This deployment accepts one account.");
    }

    c.set("user", user);
    await next();
  };
}
