/**
 * What the app's own model calls cost (issue #220): every seam function is
 * counted, by `metered()` where the seam is made, and `GET /api/usage` reads
 * the month back by kind. Counts, tokens and dollars only. Every value is
 * INVENTED.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { metered, METERED, type ModelCallKind } from "~/model/metered";
import type { ModelSeam, ModelUsage } from "~/model";
import { estimateCost } from "~/pipeline/cost";
import { harness, stubModel, type Client, type Harness, type StubModel } from "./helpers/harness";
import { SECOND_EMAIL, seedAllowedUser } from "./helpers/seed";

const USAGE: ModelUsage = { inputTokens: 1_200, outputTokens: 300, cacheCreationInputTokens: 0, cacheReadInputTokens: 0 };

/** The seam's functions, as the stub implements every one of them. */
const seamFunctions = (stub: StubModel) =>
  (Object.keys(stub) as (keyof StubModel)[]).filter((key) => typeof stub[key] === "function").sort();

describe("metered()", () => {
  it("names how every seam function is counted", () => {
    expect(Object.keys(METERED).sort()).toEqual(seamFunctions(stubModel()));
  });

  it("records each call once, after the caller's own onUsage, with the caller's numbers", async () => {
    const stub = stubModel();
    stub.usage = USAGE;
    const recorded: ModelCallKind[] = [];
    const callers: string[] = [];
    const seam = metered(stub as ModelSeam, (kind) => void recorded.push(kind));
    const ctx = { onUsage: () => void callers.push("caller") };

    await seam.extractFacts("text", { waiting: "interactive", onUsage: ctx.onUsage } as never);
    await seam.generateRender([], {} as never, ctx);
    await seam.gradeFacts([], ctx);
    await seam.explainFlag({} as never, ctx);
    await seam.readPosting("posting", ctx);
    await seam.captureClaims("text", {} as never, ctx);
    await seam.shortenResumeLines([], ctx);
    // Called without a context: still counted.
    await seam.readPosting("posting");

    expect(recorded).toEqual(["import", "document", "sort", "explain", "read_posting", "capture", "document", "read_posting"]);
    expect(callers).toHaveLength(7);
  });

  it("never fails a call because recording it failed, and waits for the write before resolving", async () => {
    const stub = stubModel();
    stub.usage = USAGE;
    let written = false;
    const slow = metered(stub as ModelSeam, () => new Promise((resolve) => setTimeout(() => resolve((written = true)), 20)));
    await slow.readPosting("posting");
    expect(written).toBe(true);

    const broken = metered(stub as ModelSeam, () => {
      throw new Error("the table is gone");
    });
    await expect(broken.readPosting("posting")).resolves.toBeDefined();
    const rejecting = metered(stub as ModelSeam, () => Promise.reject(new Error("the write failed")));
    await expect(rejecting.readPosting("posting")).resolves.toBeDefined();
  });

  it("counts nothing for a call that fails before it reports", async () => {
    const stub = stubModel();
    stub.usage = USAGE;
    stub.postings.push(new Error("unreachable") as never);
    const recorded: ModelCallKind[] = [];
    const seam = metered(stub as ModelSeam, (kind) => void recorded.push(kind));
    await expect(seam.readPosting("posting")).rejects.toThrow();
    expect(recorded).toEqual([]);
  });
});

describe("GET /api/usage", () => {
  let app: Harness;
  let client: Client;
  beforeEach(async () => {
    app = harness();
    app.model.usage = USAGE;
    client = app.as(await seedAllowedUser());
  });

  const posting = "Vellum Tideworks is hiring a backend engineer for its harbour scheduling service, in Tokyo.";

  it("reads the month's calls back by kind, with their estimated cost", async () => {
    expect((await client.post("/api/applications/read-posting", { jobDescription: posting })).status).toBe(200);
    expect((await client.post("/api/applications/read-posting", { jobDescription: posting })).status).toBe(200);

    const usage = await client.json<{ kinds: { kind: string; calls: number; dollars: number }[]; calls: number; dollars: number; ratesReadOn: string }>(
      "/api/usage",
    );
    const one = estimateCost({ chunksTotal: 0, chunksDone: 0, chunksFailed: 0, chunksWithoutUsage: 0, ...USAGE }).total;
    expect(usage.kinds).toEqual([{ kind: "read_posting", calls: 2, dollars: Math.round(one * 2 * 100) / 100 }]);
    expect(usage.calls).toBe(2);
    expect(usage.ratesReadOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(JSON.stringify(usage)).not.toContain("Vellum");
  });

  it("is per user, and per month", async () => {
    await client.post("/api/applications/read-posting", { jobDescription: posting });
    const other = app.as(await seedAllowedUser(SECOND_EMAIL));
    expect((await other.json<{ calls: number }>("/api/usage")).calls).toBe(0);
    expect((await client.json<{ calls: number }>("/api/usage?month=2020-01")).calls).toBe(0);
    expect((await client.get("/api/usage?month=2026-13")).status).toBe(422);
  });

  it("refuses a signed-out caller", async () => {
    expect((await app.anonymous().get("/api/usage")).status).toBe(401);
  });
});
