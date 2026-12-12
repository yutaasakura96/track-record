/**
 * This month's model use (issue #220): what the app's own buttons have cost on
 * the deployment's key, by kind. An estimate at the rates `src/pipeline/cost.ts`
 * holds; the Anthropic Console has the bill. Writing through Claude's connector
 * is not counted here, because it is paid on the author's own plan.
 */
import { failureText, useUsage, type MonthUsage } from "../api";
import { Panel } from "./ui";

const KIND: Record<MonthUsage["kinds"][number]["kind"], string> = {
  import: "Reading imported documents",
  document: "Writing documents",
  sort: "Sorting facts",
  explain: "Explaining flags",
  read_posting: "Reading job postings",
  capture: "Quick capture",
};

const dollars = (n: number) => `$${n.toFixed(2)}`;
const calls = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "call" : "calls"}`;

export function UsagePanel() {
  const usage = useUsage();
  return (
    <Panel heading="This month's model use">
      <p className="text-small text-text-dim">
        What this app&apos;s own buttons (Import, Generate, Read it, Explain this) have used of its API credits this
        month. Writing in Claude is paid on your own plan and is not counted here.
      </p>
      {usage.isPending ? (
        <p className="mt-14 text-small text-text-dim">Loading…</p>
      ) : usage.isError ? (
        <p role="alert" className="mt-14 text-smaller text-removed">
          {failureText(usage.error)}
        </p>
      ) : usage.data.calls === 0 ? (
        <p className="mt-14 text-small text-text-faint">No model calls this month.</p>
      ) : (
        <>
          <dl className="mt-14 grid gap-6">
            {usage.data.kinds.map((row) => (
              <div key={row.kind} className="flex items-center gap-12 text-small border-b border-border-inner pb-6">
                <dt className="text-text-secondary">{KIND[row.kind]}</dt>
                <dd className="ml-auto text-text-dimmer">{calls(row.calls)}</dd>
                <dd className="text-text-strong">{dollars(row.dollars)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 text-small text-text-strong">
            About {dollars(usage.data.dollars)} in {calls(usage.data.calls)}, {usage.data.month}.
          </p>
          <p className="mt-4 text-smaller text-text-faint">
            An estimate at the prices read on {usage.data.ratesReadOn}. The Anthropic Console has the bill.
          </p>
        </>
      )}
    </Panel>
  );
}
