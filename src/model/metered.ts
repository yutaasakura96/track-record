/**
 * Every call the seam makes, reported once (issue #220).
 *
 * Usage already reaches the callers through `onUsage`, and some of them store
 * it on their own rows (import chunks, proposals, flag explanations). Others,
 * reading a posting, Quick capture and sorting, only logged it, so no total of
 * what the app spends could be read back. Wrapping the seam where it is made,
 * once per request and once per workflow, records every function: the table
 * below is keyed by the seam's own function names, so one added to `ModelSeam`
 * later does not compile until it says how it is counted.
 *
 * The caller's own `onUsage` still runs, first, with the same numbers.
 */
import type { ModelSeam, ModelUsage } from "./types";

/** What the usage view groups a call under. */
export type ModelCallKind = "import" | "document" | "sort" | "explain" | "read_posting" | "capture";

/**
 * Each seam function: what it is counted as, and where its context argument
 * sits (the last one, the one that carries `onUsage`).
 */
export const METERED: { [K in keyof ModelSeam]: { kind: ModelCallKind; context: number } } = {
  extractFacts: { kind: "import", context: 1 },
  generateRender: { kind: "document", context: 2 },
  shortenResumeLines: { kind: "document", context: 1 },
  gradeFacts: { kind: "sort", context: 1 },
  explainFlag: { kind: "explain", context: 1 },
  readPosting: { kind: "read_posting", context: 1 },
  captureClaims: { kind: "capture", context: 2 },
};

/**
 * Records one call. The call it belongs to waits for it before resolving, so a
 * Worker's request or a workflow step never ends with the row unwritten. A
 * failure is swallowed: a lost count, never a failed call.
 */
export type RecordCall = (kind: ModelCallKind, usage: ModelUsage) => Promise<unknown> | void;

export function metered(seam: ModelSeam, record: RecordCall): ModelSeam {
  const wrapped: Partial<Record<keyof ModelSeam, unknown>> = {};
  for (const name of Object.keys(METERED) as (keyof ModelSeam)[]) {
    const { kind, context } = METERED[name];
    const original = seam[name] as (...args: unknown[]) => Promise<unknown>;
    wrapped[name] = async (...args: unknown[]) => {
      const given = (args[context] ?? {}) as { onUsage?: (usage: ModelUsage) => void };
      const writes: Promise<unknown>[] = [];
      const next = [...args];
      next[context] = {
        ...given,
        onUsage: (usage: ModelUsage) => {
          given.onUsage?.(usage);
          try {
            const written = record(kind, usage);
            if (written) writes.push(Promise.resolve(written).catch(() => undefined));
          } catch {
            // Counted or not, the call itself succeeded.
          }
        },
      };
      try {
        return await original.apply(seam, next);
      } finally {
        await Promise.all(writes);
      }
    };
  }
  return wrapped as ModelSeam;
}
