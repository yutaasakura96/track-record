/**
 * The 職務経歴書's 保有資格 and 学歴, filled from the record (issue #117).
 *
 * The register used to ask the model to copy both lists. It copied a
 * certification name that already carried its verb and added 取得 to it, and
 * nothing held the two documents sent together — this one and the 履歴書 — to
 * the same name or month. The 履歴書 has always derived the same rows in code
 * (`./rirekisho-rows.ts`); this prints those rows, so the two agree by
 * construction, and the model is told the sections are not its to write.
 *
 * The rows are spliced into the generated content before it is stored, rather
 * than added when the file is built, so the review, the in-app view and the
 * download all show the same thing, and a version keeps the rows it was
 * reviewed with.
 */
import type { RenderFact, RenderSpec } from "~/model/types";
export { isStackItem, rankStack, curatedStackFilter, type RankedStack } from "./tech-stack";
import type { Block, RenderContent, RenderSection } from "~/shared/render-content";
import { leavesOutEducation } from "~/shared/education";
import { EMPLOYER_CHAPTER_PREFIX, employerChapterKey, employerIdOfChapter } from "./chapters";
import { curatedStackFilter, rankStack } from "./tech-stack";
import { RENDER_DEFINITIONS } from "./spec";
import { isExpired } from "./shikaku";
import {
  certificationText,
  educationRows,
  shikakuRows,
  type DerivedRow,
  type RirekishoEducation,
} from "./rirekisho-rows";

export const CERTIFICATIONS_SECTION = "certifications";
export const EDUCATION_SECTION = "education";
/** The section the record's two are placed before. Without it, they close the document. */
const PLACED_BEFORE = "self_pr";

/** `2016年6月　応用情報技術者試験　合格`: the 履歴書's row, with its 年 and 月 columns folded in. */
const rowText = (r: DerivedRow) => `${r.year}年${r.month}月　${r.text}`;

/**
 * The two sections, in the document's direction. Empty sections are left out,
 * as the register omits a section with nothing behind it.
 */
export function recordSections(spec: RenderSpec, today: string): RenderSection[] {
  const educations: RirekishoEducation[] = spec.educations
    .filter((e) => !leavesOutEducation(spec.kind, e.level))
    // `institution` is already the Japanese name where the record has one.
    .map((e) => ({ ...e, institutionJa: null }));
  // A lapsed certification is left off, as it is on the 履歴書 (`./shikaku.ts`).
  const held = spec.certifications
    .filter((c) => !isExpired(c.expiresOn, today))
    // `name` is already the Japanese name where the record has one.
    .map((c) => ({ name: c.name, nameJa: null, issuedOn: c.issuedOn, expiresOn: c.expiresOn }));

  // The 履歴書's rows read ascending; a 逆編年体 document reverses them. A
  // certification with no date has no place in a dated list and closes it.
  const ordered = (rows: DerivedRow[]) => (RENDER_DEFINITIONS[spec.kind].chronology === "newest_first" ? [...rows].reverse() : rows);
  const certificationRows = [
    ...ordered(shikakuRows(held, educations, today)).map(rowText),
    ...held.filter((c) => c.issuedOn === null).map(certificationText),
  ];
  const educationLines = ordered(educationRows(educations)).map(rowText);

  const section = (key: string, heading: string, lines: string[]): RenderSection[] =>
    lines.length === 0
      ? []
      : [{ key, heading, blocks: lines.map((text) => ({ id: "", kind: "row", text, factIds: [] })) }];
  return [
    ...section(CERTIFICATIONS_SECTION, "保有資格", certificationRows),
    ...section(EDUCATION_SECTION, "学歴", educationLines),
  ];
}

/**
 * The generated content with the record's sections in place: any the model
 * wrote anyway are dropped, the record's go before 自己PR, and every block is
 * numbered again so ids stay unique within the version.
 */
export function withRecordSections(content: RenderContent, spec: RenderSpec, today: string): RenderContent {
  const generated = content.sections.filter(
    (s) => s.key !== CERTIFICATIONS_SECTION && s.key !== EDUCATION_SECTION,
  );
  const at = generated.findIndex((s) => s.key === PLACED_BEFORE);
  const cut = at === -1 ? generated.length : at;
  const sections = [...generated.slice(0, cut), ...recordSections(spec, today), ...generated.slice(cut)];
  let n = 0;
  return {
    sections: sections.map((s) => ({
      ...s,
      blocks: s.blocks.map((b): Block => ({ ...b, id: `blk_${++n}` })),
    })),
  };
}

/* ------------------------------------------------------- the v2 layout */

/**
 * The 職務経歴書 laid out from the record (`docs/specs/shokumu-template.md`).
 *
 * The model writes, per employer, one short paragraph saying what the author
 * did there and the outcome bullets, under a section keyed by the employer's
 * id, as the résumé's are; a project filed under an employer gets a section of
 * its own. Everything else in an employer's block — header, roles, 事業内容,
 * 資本金・従業員数 — is printed from the record when the file is built, and
 * the 技術スタック row is computed here from the facts the block cites.
 */

export const SUMMARY_SECTION = "summary";
export const SKILLS_SECTION = "skills";
export const SELF_PR_SECTION = "self_pr";
/** The v1 section every employer group sat in. Its presence marks a version written before this layout. */
export const LEGACY_EXPERIENCE_SECTION = "experience";

export const SHOKUMU_PROJECT_PREFIX = "project:";
export const shokumuProjectKey = (projectId: string): string => `${SHOKUMU_PROJECT_PREFIX}${projectId}`;
export const projectIdOfSection = (key: string): string | null =>
  key.startsWith(SHOKUMU_PROJECT_PREFIX) && key.length > SHOKUMU_PROJECT_PREFIX.length
    ? key.slice(SHOKUMU_PROJECT_PREFIX.length)
    : null;

/** Is this one of the per-employer or per-project sections whose bullets are 職務経歴? */
export const isExperienceSectionKey = (key: string): boolean =>
  key === LEGACY_EXPERIENCE_SECTION || employerIdOfChapter(key) !== null || projectIdOfSection(key) !== null;

/** A version laid out by this module: one written with a section per employer. */
export const isLaidOutShokumu = (content: RenderContent): boolean =>
  content.sections.some((s) => s.key.startsWith(EMPLOYER_CHAPTER_PREFIX)) &&
  !content.sections.some((s) => s.key === LEGACY_EXPERIENCE_SECTION);

export const TECH_STACK_LABEL = "技術スタック：";

/** The label of the bullets under an employer, and under a project. */
export const ACHIEVEMENTS_LABEL = "主な実績：";
export const PROJECT_OUTCOMES_LABEL = "技術的成果：";

/* ----------------------------------------------------------- bullet budget */

export interface ShokumuBudget {
  min: number;
  max: number;
}

const RECENT_EMPLOYERS = 2;
const OLD_ROLE_MONTHS = 8 * 12;
const monthIndex = (isoDate: string) => Number(isoDate.slice(0, 4)) * 12 + Number(isoDate.slice(5, 7)) - 1;

/**
 * How many outcome bullets one employer gets, by its place in the newest-first
 * list and how long ago it ended. The owner's hand-made 職務経歴書 runs five a
 * project; the generated one ran twenty for a single five-month role. Age wins
 * over position, as it does for the résumé.
 */
export function shokumuBulletBudget(position: number, endedOn: string | null, today: string): ShokumuBudget {
  if (endedOn !== null && monthIndex(today) - monthIndex(endedOn) > OLD_ROLE_MONTHS) return { min: 1, max: 2 };
  if (position < RECENT_EMPLOYERS) return { min: 4, max: 6 };
  return { min: 2, max: 4 };
}

/* ----------------------------------------------------- shaping a generation */

/**
 * What the model returned, reduced to the sections this layout asks for, in
 * the order the document reads them. Headings are the record's. Each
 * employer's section keeps at most one paragraph, first, and then its bullets
 * up to the budget, the ones the model put first; a project's keeps one
 * paragraph and its bullets. 保有資格 and 学歴 are dropped here and put back
 * from the record by {@link withRecordSections}.
 */
export function shapeShokumuContent(content: RenderContent, spec: Pick<RenderSpec, "employers" | "projects">): RenderContent {
  const byKey = new Map(content.sections.map((s) => [s.key, s]));
  const take = (key: string, heading: string, blocks: Block[]): RenderSection[] =>
    blocks.length === 0 ? [] : [{ key, heading, blocks }];
  const describedAndBullets = (blocks: readonly Block[], max: number): Block[] => {
    const paragraph = blocks.find((b) => b.kind === "paragraph");
    const bullets = blocks.filter((b) => b.kind === "bullet").slice(0, max);
    return [...(paragraph ? [paragraph] : []), ...bullets];
  };

  const summary = byKey.get(SUMMARY_SECTION)?.blocks.filter((b) => b.kind === "paragraph") ?? [];
  const skills = byKey.get(SKILLS_SECTION)?.blocks.filter((b) => b.kind === "row" || b.kind === "paragraph") ?? [];
  const selfPr = byKey.get(SELF_PR_SECTION)?.blocks.filter((b) => b.kind === "paragraph") ?? [];

  const experience = spec.employers.flatMap((employer) => {
    const key = employerChapterKey(employer.id);
    const own = take(key, employer.name, describedAndBullets(byKey.get(key)?.blocks ?? [], employer.bullets?.max ?? Infinity));
    const projects = spec.projects
      .filter((p) => p.employerId === employer.id)
      .flatMap((p) => take(shokumuProjectKey(p.id), p.name, describedAndBullets(byKey.get(shokumuProjectKey(p.id))?.blocks ?? [], employer.bullets?.max ?? Infinity)));
    return [...own, ...projects];
  });

  return {
    sections: [
      ...take(SUMMARY_SECTION, "経歴要約", summary),
      ...take(SKILLS_SECTION, "活かせるスキル・経験", skills),
      ...experience,
      ...take(SELF_PR_SECTION, "自己PR", selfPr),
    ],
  };
}

/* --------------------------------------------------------- 技術スタック */

/**
 * The 技術スタック row for one employer: {@link rankStack} over the blocks its
 * section (and its projects' sections) hold, at most {@link TECH_STACK_CAP}.
 * Its factIds are the facts that named a technology it lists.
 */
export function techStackRow(
  blocks: readonly Block[],
  facts: readonly Pick<RenderFact, "id" | "technologies">[],
  allowed: ReadonlySet<string> | null = null,
  names: ReadonlyMap<string, string> = new Map(),
): Block | null {
  const stack = rankStack(blocks, facts, allowed, names);
  if (stack === null) return null;
  return { id: "", kind: "row", text: `${TECH_STACK_LABEL}${stack.names.join("、")}`, factIds: stack.factIds };
}

/**
 * The laid-out content with each employer's 技術スタック row in place: after
 * its projects, so it closes the employer's block. A row the model wrote is
 * replaced.
 *
 * When the author has curated their skills, only a curated skill is listed. A
 * fact's technologies are whatever the import tagged, and a restricted fact can
 * tag a client's own system by name; the curation is the author's word on what
 * a reader should see (`docs/specs/shokumu-template.md`).
 */
export function withTechStacks(
  content: RenderContent,
  spec: Pick<RenderSpec, "employers" | "projects"> & Partial<Pick<RenderSpec, "curatedSkills">>,
  facts: readonly Pick<RenderFact, "id" | "technologies">[],
): RenderContent {
  const { allowed, names } = curatedStackFilter(spec.curatedSkills);
  const stripped = content.sections.map((s) => ({
    ...s,
    blocks: s.blocks.filter((b) => !(b.kind === "row" && b.text.startsWith(TECH_STACK_LABEL))),
  }));
  const sections: RenderSection[] = [];
  for (const employer of spec.employers) {
    const ownKey = employerChapterKey(employer.id);
    const projectKeys = new Set(spec.projects.filter((p) => p.employerId === employer.id).map((p) => shokumuProjectKey(p.id)));
    const group = stripped.filter((s) => s.key === ownKey || projectKeys.has(s.key));
    if (group.length === 0) continue;
    const row = techStackRow(group.flatMap((s) => s.blocks), facts, allowed, names);
    const last = group.at(-1)!;
    for (const section of group) {
      sections.push(section === last && row ? { ...section, blocks: [...section.blocks, row] } : section);
    }
  }
  const experienceKeys = new Set(sections.map((s) => s.key));
  // Everything else keeps its place: the experience groups go where the first of them was.
  const out: RenderSection[] = [];
  let placed = false;
  for (const section of stripped) {
    if (isExperienceSectionKey(section.key) && section.key !== LEGACY_EXPERIENCE_SECTION) {
      if (!placed && experienceKeys.size > 0) {
        out.push(...sections);
        placed = true;
      }
      continue;
    }
    out.push(section);
  }
  if (!placed) out.push(...sections);
  return { sections: out };
}

/* ------------------------------------------------------------- warnings */

/**
 * The advisory for the employers the 職務経歴書 includes with no confirmed
 * 事業内容 line (issue #177): one line naming them all, not one each (#213),
 * which stacked four identical sentences over the review's buttons. Never
 * blocking: an employer prints without the row, and the author adds the line
 * once, on the Record. Names come from the record; nothing here quotes a fact.
 */
export function businessLineWarnings(spec: Pick<RenderSpec, "kind" | "employers">): string[] {
  if (spec.kind !== "shokumu_keirekisho") return [];
  const missing = spec.employers.filter((e) => !e.businessLineJa?.trim()).map((e) => e.name);
  if (missing.length === 0) return [];
  if (missing.length === 1) {
    return [`${missing[0]} has no 事業内容 line, so the 職務経歴書 prints none under it. Add one to the employer on the Record.`];
  }
  return [
    `${missing.length} employers have no 事業内容 line, so the 職務経歴書 prints none under them: ${missing.join(", ")}. Add one to each employer on the Record.`,
  ];
}
