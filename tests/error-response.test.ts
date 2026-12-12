/**
 * A race no route named is a 409 the author can act on, never a 500 (docs/06,
 * 2026-12-12). Driven through a real Hono app with the app's own error
 * handler, the way a route's throw reaches the client.
 */
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { ApiError, errorResponse } from "~/server/http/errors";

/** What drizzle throws for a unique violation: the driver's error as the cause. */
function uniqueViolation(constraint: string) {
  return new Error("Failed query: insert into …", {
    cause: Object.assign(new Error("duplicate key value violates unique constraint"), { code: "23505", constraint }),
  });
}

function appThrowing(error: unknown) {
  const app = new Hono();
  app.get("/", () => {
    throw error;
  });
  app.onError((err, c) => errorResponse(c, err));
  return app;
}

describe("errorResponse", () => {
  it("answers 409 conflict to a unique violation no route named", async () => {
    const response = await appThrowing(uniqueViolation("application_documents_one_rirekisho")).request("/");
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("conflict");
    expect(body.error.message).not.toContain("application_documents");
  });

  it("still answers 500 to any other database error", async () => {
    const other = new Error("Failed query", { cause: Object.assign(new Error("deadlock"), { code: "40P01" }) });
    const response = await appThrowing(other).request("/");
    expect(response.status).toBe(500);
  });

  it("keeps a route's own answer when it named the race", async () => {
    const response = await appThrowing(new ApiError("conflict", "A newer version exists.")).request("/");
    expect(response.status).toBe(409);
    expect(((await response.json()) as { error: { message: string } }).error.message).toBe("A newer version exists.");
  });
});
