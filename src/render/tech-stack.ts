/**
 * A document's technology line, counted from what its blocks cite: the
 * 職務経歴書's 技術スタック row (`./shokumu.ts`) and the English résumé's
 * Technologies line (`./resume.ts`). Kept apart from both, with nothing but
 * the skills module beneath it, so the résumé — which the Skills screen loads
 * in the browser — does not pull the 職務経歴書's register and its templates
 * into the client bundle.
 */
import type { RenderFact, RenderSpec } from "~/model/types";
import type { Block } from "~/shared/render-content";
import { skillDisplayName, skillKey } from "~/shared/skills";
import { TECH_STACK_CAP } from "./skill-lists";

/**
 * Formats, protocols and status codes: what a fact names and no reader counts
 * as a skill. The 2026-11-14 review found CSV, JSON, MIME, DHCP and HTTP 503
 * in every 技術スタック row.
 */
const NOT_A_STACK_ITEM =
  /^(?:csv|json|xml|yaml|yml|html|mime|dhcp|dns|tcp|ip|udp|http|https|tls|ssl|rdp|ssh|qr|qrコード|qr ?codes?|pdf|excel|utf-?8|http ?\d{3}|\d{3})$/iu;

export const isStackItem = (technology: string): boolean => {
  const name = technology.trim();
  return name !== "" && !NOT_A_STACK_ITEM.test(name) && !/^http\s?\d{3}$/iu.test(name);
};

/** The technologies a set of blocks cites, ranked, and the facts that named them. */
export interface RankedStack {
  names: string[];
  factIds: string[];
}

/**
 * The technologies named by the facts `blocks` cite, the most-cited first,
 * each once (folded by `skillKey`), formats and protocols removed, at most
 * `cap`. Null when they name none. Shared by the 職務経歴書's 技術スタック row
 * and the English résumé's Technologies line, so the two count alike.
 * `keep` refuses a name the document cannot print: the résumé passes one that
 * drops Japanese script.
 */
export function rankStack(
  blocks: readonly Block[],
  facts: readonly Pick<RenderFact, "id" | "technologies">[],
  allowed: ReadonlySet<string> | null = null,
  names: ReadonlyMap<string, string> = new Map(),
  cap: number = TECH_STACK_CAP,
  keep: (name: string) => boolean = () => true,
): RankedStack | null {
  const byId = new Map(facts.map((f) => [f.id, f]));
  const counted = new Map<string, { name: string; count: number; first: number; factIds: Set<string> }>();
  let order = 0;
  for (const block of blocks) {
    for (const id of block.factIds) {
      for (const technology of byId.get(id)?.technologies ?? []) {
        if (!isStackItem(technology)) continue;
        const key = skillKey(technology);
        if (key === "" || (allowed !== null && !allowed.has(key))) continue;
        const name = names.get(key) ?? skillDisplayName(technology);
        if (!keep(name)) continue;
        const entry = counted.get(key) ?? { name, count: 0, first: order++, factIds: new Set<string>() };
        entry.count++;
        entry.factIds.add(id);
        counted.set(key, entry);
      }
    }
  }
  const listed = [...counted.values()].sort((a, b) => b.count - a.count || a.first - b.first).slice(0, cap);
  if (listed.length === 0) return null;
  return { names: listed.map((t) => t.name), factIds: [...new Set(listed.flatMap((t) => [...t.factIds]))] };
}

/**
 * What the author's curation allows into a technology line, and how it spells
 * each: `allowed` is null when nothing is curated, and a fact tagged
 * `Next.js 15` prints as the curated `Next.js`.
 */
export function curatedStackFilter(curatedSkills: RenderSpec["curatedSkills"] | undefined): {
  allowed: ReadonlySet<string> | null;
  names: ReadonlyMap<string, string>;
} {
  const curated = curatedSkills?.flatMap((g) => g.skills) ?? null;
  const allowed = curated === null || curated.length === 0 ? null : new Set(curated.map(skillKey).filter(Boolean));
  const names = new Map((curated ?? []).map((name) => [skillKey(name), skillDisplayName(name)] as const).reverse());
  return { allowed, names };
}
