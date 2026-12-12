/**
 * The usage view's store (issue #220): one row per model call the app makes
 * with its own key, and the month's sums read back by kind.
 *
 * Rows hold a kind and four token counts. No prompt, claim or text ever
 * reaches this table, and nothing here logs.
 */
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { modelCalls } from "../db/schema";
import { newId } from "../http/ids";
import type { ModelCallKind, RecordCall } from "~/model/metered";
import { estimateCost, RATES_READ_ON } from "~/pipeline/cost";

/** Writes each call for `userId`, or for whoever `userId()` names when it is asked (a request's user is known after auth). */
export function recordModelCalls(db: Db, userId: string | (() => string | null | undefined)): RecordCall {
  return (kind, usage) => {
    const owner = typeof userId === "function" ? userId() : userId;
    if (!owner) return;
    return db.insert(modelCalls).values({
      id: newId("modelCall"),
      userId: owner,
      kind,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheCreationInputTokens: usage.cacheCreationInputTokens,
      cacheReadInputTokens: usage.cacheReadInputTokens,
    });
  };
}

export const KIND_ORDER: readonly ModelCallKind[] = ["import", "document", "sort", "explain", "read_posting", "capture"];

export interface MonthUsage {
  /** `YYYY-MM`, the calendar month in Tokyo. */
  month: string;
  kinds: { kind: ModelCallKind; calls: number; dollars: number }[];
  calls: number;
  dollars: number;
  /** The day the rates were read off the pricing page (`src/pipeline/cost.ts`). */
  ratesReadOn: string;
}

/** The first instant of a Tokyo month, and of the next. */
function monthBounds(month: string): [Date, Date] {
  const [year, m] = month.split("-").map(Number) as [number, number];
  const start = new Date(Date.UTC(year, m - 1, 1, -9));
  const end = new Date(Date.UTC(year, m, 1, -9));
  return [start, end];
}

export const tokyoMonth = (now: Date) => new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 7);

export async function monthUsage(db: Db, userId: string, month: string): Promise<MonthUsage> {
  const [start, end] = monthBounds(month);
  const rows = await db
    .select({
      kind: modelCalls.kind,
      calls: sql<number>`count(*)::int`,
      inputTokens: sql<number>`coalesce(sum(${modelCalls.inputTokens}), 0)::bigint`,
      outputTokens: sql<number>`coalesce(sum(${modelCalls.outputTokens}), 0)::bigint`,
      cacheCreationInputTokens: sql<number>`coalesce(sum(${modelCalls.cacheCreationInputTokens}), 0)::bigint`,
      cacheReadInputTokens: sql<number>`coalesce(sum(${modelCalls.cacheReadInputTokens}), 0)::bigint`,
    })
    .from(modelCalls)
    .where(and(eq(modelCalls.userId, userId), gte(modelCalls.calledAt, start), lt(modelCalls.calledAt, end)))
    .groupBy(modelCalls.kind);

  const byKind = new Map(rows.map((row) => [row.kind, row]));
  const kinds = KIND_ORDER.flatMap((kind) => {
    const row = byKind.get(kind);
    if (!row) return [];
    const { total } = estimateCost({
      chunksTotal: 0,
      chunksDone: 0,
      chunksFailed: 0,
      chunksWithoutUsage: 0,
      inputTokens: Number(row.inputTokens),
      outputTokens: Number(row.outputTokens),
      cacheCreationInputTokens: Number(row.cacheCreationInputTokens),
      cacheReadInputTokens: Number(row.cacheReadInputTokens),
    });
    return [{ kind, calls: row.calls, dollars: Math.round(total * 100) / 100 }];
  });
  return {
    month,
    kinds,
    calls: kinds.reduce((sum, k) => sum + k.calls, 0),
    dollars: Math.round(kinds.reduce((sum, k) => sum + k.dollars, 0) * 100) / 100,
    ratesReadOn: RATES_READ_ON,
  };
}
