/**
 * The 職務経歴書 and the Japanese career story, as their files print them
 * (issue #117, review §4.1).
 *
 * Both went through `toDocx`, the generic renderer the English résumé had
 * already left: Word's defaults, Times New Roman beside a Japanese font, blue
 * headings, and each employer's line a paragraph of the model's prose that ran
 * into the employer before it. This is the document both formats are set from
 * instead — the `.docx` (`./japanese-docx.ts`), the PDF (`./japanese-pdf.ts`),
 * the Markdown and the page on the screen — so the four cannot disagree.
 *
 * **Each employer's header is the record's, not the model's.** The 職務経歴
 * section is a run of groups, each opened by one paragraph (`docs/03` §4.2).
 * That paragraph is now only the employer's name, and here it is joined to the
 * record by the same name resolution the attribution check uses
 * (`./attribution.ts`), then printed as a header: 会社名, 雇用形態, the period
 * and the roles held there, all as the record holds them on the day the file
 * is built. A version written before this, whose opening paragraph also
 * carries a period and roles in the model's words, resolves the same way, so
 * every version downloads with a header the record vouches for. A paragraph
 * naming no employer is printed as it was written rather than refused: the
 * 職務経歴書 has no other way to say which employer it is.
 */
import { RENDER_TITLE, type BlockKind, type RenderContent, type RenderKind, type RenderSection } from "~/shared/render-content";
import type { RenderFact, RenderSpec } from "~/model/types";
import { resolveEmployer } from "./attribution";
import { documentFilename, kindLabel } from "./filename";
import { documentDate, identityLines, type RenderIdentity } from "./identity";
import { PROSE_SECTION_KEYS } from "./rirekisho";
import { employerIdOfChapter } from "./chapters";
import {
  ACHIEVEMENTS_LABEL,
  PROJECT_OUTCOMES_LABEL,
  SKILLS_SECTION,
  isExperienceSectionKey,
  isLaidOutShokumu,
  projectIdOfSection,
} from "./shokumu";
import { capitalInJapanese } from "./yen";
import { isStoryTable, storyRowCells } from "./story-table";

export type EmploymentType = "full_time" | "contract" | "dispatch" | "part_time" | "independent";

/** 雇用形態 as a 職務経歴書 writes it beside the company. */
export const EMPLOYMENT_JA: Record<EmploymentType, string> = {
  full_time: "正社員",
  contract: "契約社員",
  dispatch: "派遣社員",
  part_time: "アルバイト",
  independent: "個人事業主",
};

/** One employer as the header reads it from the record. */
export interface JapaneseEmployer {
  id: string;
  nameJa: string;
  nameLatin: string | null;
  employmentType: EmploymentType;
  startedOn: string;
  endedOn: string | null;
  /** Oldest first. */
  roles: { title: string; startedOn: string; endedOn: string | null }[];
  /**
   * 事業内容, 資本金 in yen and 従業員数: printed under the header by the
   * laid-out 職務経歴書. 事業内容 is the author's confirmed line
   * (`business_line_ja`), never the stored description (issue #177).
   */
  businessLineJa?: string | null;
  capitalYen?: number | null;
  headcount?: number | null;
}

export interface EmployerHeader {
  kind: "employer";
  name: string;
  employment: string;
  period: string;
  /** The roles held there, or null when the record holds none with a title. */
  roles: string | null;
  factIds: string[];
}

/**
 * A two-column table, label | description: the skills section of the laid-out
 * 職務経歴書, and the story's anchors and routing chapters (`./story-table.ts`).
 * `wide` gives the label half the width, for a label that is a question.
 */
export interface JapaneseTable {
  kind: "table";
  rows: { label: string; text: string; factIds: string[] }[];
  wide?: boolean;
}

export type JapaneseBlock = EmployerHeader | JapaneseTable | { kind: BlockKind; text: string; factIds: string[] };

export interface JapaneseSection {
  key: string;
  heading: string;
  blocks: JapaneseBlock[];
}

export interface JapaneseDocument {
  kind: RenderKind;
  title: string;
  /** 「2026年10月23日現在」, or null for a kind that is not dated. */
  stamp: string | null;
  name: string;
  contact: string[];
  sections: JapaneseSection[];
}

/** The section whose paragraphs open employers (`docs/03` §4.2). */
const EXPERIENCE = "experience";

/** `2019-01-01` → `2019年1月`. */
export const monthJa = (iso: string) => `${Number(iso.slice(0, 4))}年${Number(iso.slice(5, 7))}月`;

/** `2019年1月～2020年6月`, or `2020年7月～現在` while it continues. */
export const periodJa = (startedOn: string, endedOn: string | null) =>
  `${monthJa(startedOn)}～${endedOn ? monthJa(endedOn) : "現在"}`;

function rolesLine(roles: JapaneseEmployer["roles"]): string | null {
  const titled = roles.filter((r) => r.title.trim());
  if (titled.length === 0) return null;
  if (titled.length === 1) return titled[0]!.title.trim();
  return titled.map((r) => `${r.title.trim()}（${periodJa(r.startedOn, r.endedOn)}）`).join("、");
}

export function employerHeader(employer: JapaneseEmployer, factIds: string[] = []): EmployerHeader {
  return {
    kind: "employer",
    name: employer.nameJa,
    employment: EMPLOYMENT_JA[employer.employmentType],
    period: periodJa(employer.startedOn, employer.endedOn),
    roles: rolesLine(employer.roles),
    factIds,
  };
}

/** The header as one line of text, for the Markdown and the screen: 「株式会社X（正社員）　2019年1月～2020年6月」. */
export const headerLine = (header: EmployerHeader) => `${header.name}（${header.employment}）　${header.period}`;

export function assembleJapanese(args: {
  kind: RenderKind;
  content: RenderContent;
  identity: RenderIdentity;
  today: string;
  employers: readonly JapaneseEmployer[];
}): JapaneseDocument {
  const { kind, content, identity, today, employers } = args;
  const named = employers.map((e) => ({
    employer: e,
    record: { id: e.id, names: [e.nameJa, ...(e.nameLatin ? [e.nameLatin] : [])], copy: [] },
  }));
  const [name = "", ...contact] = identityLines(kind, identity);

  if (kind === "shokumu_keirekisho" && isLaidOutShokumu(content)) {
    return { kind, title: RENDER_TITLE[kind], stamp: documentDate(kind, today), name, contact, sections: laidOutSections(content, employers) };
  }

  const sections = content.sections
    .filter((section) => section.blocks.length > 0)
    .map((section): JapaneseSection => isStoryTable(kind, section.key) ? {
      key: section.key,
      heading: section.heading,
      blocks: [storyTable(section.key, section.blocks)],
    } : ({
      key: section.key,
      heading: section.heading,
      blocks: section.blocks.map((block): JapaneseBlock => {
        if (section.key !== EXPERIENCE || block.kind !== "paragraph") {
          return { kind: block.kind, text: block.text, factIds: block.factIds };
        }
        const id = resolveEmployer(block.text, named.map((n) => n.record));
        const employer = named.find((n) => n.employer.id === id)?.employer;
        return employer
          ? employerHeader(employer, block.factIds)
          : { kind: block.kind, text: block.text, factIds: block.factIds };
      }),
    }));

  return { kind, title: RENDER_TITLE[kind], stamp: documentDate(kind, today), name, contact, sections };
}

/** The heading the laid-out 職務経歴書 prints over its employer blocks. */
export const LAID_OUT_EXPERIENCE_HEADING = "職務経歴";

/** The record's rows under an employer's header: 事業内容, then 資本金・従業員数. */
export function employerRecordRows(employer: JapaneseEmployer): { kind: "row"; text: string; factIds: string[] }[] {
  const rows: { kind: "row"; text: string; factIds: string[] }[] = [];
  const business = employer.businessLineJa?.trim();
  if (business) rows.push({ kind: "row", text: `事業内容：${business}`, factIds: [] });
  const scale = [
    employer.capitalYen ? `資本金：${capitalInJapanese(employer.capitalYen)}` : null,
    employer.headcount ? `従業員数：${employer.headcount.toLocaleString("ja-JP")}名` : null,
  ].filter((part): part is string => part !== null);
  if (scale.length > 0) rows.push({ kind: "row", text: scale.join("　"), factIds: [] });
  return rows;
}

/** A skills section's row-and-paragraph pairs as one table. A paragraph with no label above it takes an empty label. */
export function skillsTable(blocks: readonly { kind: BlockKind; text: string; factIds: string[] }[]): JapaneseTable {
  const rows: JapaneseTable["rows"] = [];
  let label: string | null = null;
  for (const block of blocks) {
    if (block.kind === "row") {
      if (label !== null) rows.push({ label, text: "", factIds: [] });
      label = block.text.trim();
      continue;
    }
    rows.push({ label: label ?? "", text: block.text, factIds: block.factIds });
    label = null;
  }
  if (label !== null) rows.push({ label, text: "", factIds: [] });
  return { kind: "table", rows };
}

/**
 * A story's anchors or routing chapter as one table, each row split into what
 * it is about and what it says (`./story-table.ts`). The routing table's label
 * is a question, and gets the wider column.
 */
export function storyTable(key: string, blocks: readonly { text: string; factIds: string[] }[]): JapaneseTable {
  const rows = blocks.map((block) => {
    const [label, text] = storyRowCells(block.text);
    return { label, text, factIds: block.factIds };
  });
  return key === "routing" ? { kind: "table", rows, wide: true } : { kind: "table", rows };
}

/**
 * The laid-out 職務経歴書's sections (`docs/specs/shokumu-template.md`): the
 * skills as a table, and every employer and project section gathered under one
 * 職務経歴 heading, each employer opened by the record's header and rows.
 */
function laidOutSections(content: RenderContent, employers: readonly JapaneseEmployer[]): JapaneseSection[] {
  const out: JapaneseSection[] = [];
  let experience: JapaneseSection | null = null;
  for (const section of content.sections) {
    if (section.blocks.length === 0) continue;
    const employerId = employerIdOfChapter(section.key);
    const projectId = projectIdOfSection(section.key);
    if (employerId === null && projectId === null) {
      experience = null;
      out.push(
        section.key === SKILLS_SECTION
          ? { key: section.key, heading: section.heading, blocks: [skillsTable(section.blocks)] }
          : { key: section.key, heading: section.heading, blocks: section.blocks.map((b) => ({ kind: b.kind, text: b.text, factIds: b.factIds })) },
      );
      continue;
    }
    if (experience === null) {
      experience = { key: "experience", heading: LAID_OUT_EXPERIENCE_HEADING, blocks: [] };
      out.push(experience);
    }
    const blocks = experience.blocks;
    if (employerId !== null) {
      const employer = employers.find((e) => e.id === employerId);
      if (employer) blocks.push(employerHeader(employer), ...employerRecordRows(employer));
      else blocks.push({ kind: "paragraph", text: section.heading, factIds: [] });
    } else {
      blocks.push({ kind: "row", text: `プロジェクト：${section.heading}`, factIds: [] });
    }
    let labelled = false;
    for (const block of section.blocks) {
      if (block.kind === "bullet" && !labelled) {
        blocks.push({ kind: "row", text: employerId !== null ? ACHIEVEMENTS_LABEL : PROJECT_OUTCOMES_LABEL, factIds: [] });
        labelled = true;
      }
      blocks.push({ kind: block.kind, text: block.text, factIds: block.factIds });
    }
  }
  return out;
}

/** Each block as the text it prints, the header as {@link headerLine} and its roles as a line of their own. */
export function blockLines(block: JapaneseBlock): { kind: BlockKind; text: string; factIds: string[] }[] {
  if (block.kind === "table") {
    return block.rows.map((row) => ({ kind: "row" as const, text: row.label ? `${row.label}：${row.text}` : row.text, factIds: row.factIds }));
  }
  if (block.kind !== "employer") return [block];
  return [
    { kind: "paragraph", text: headerLine(block), factIds: block.factIds },
    ...(block.roles ? [{ kind: "row" as const, text: block.roles, factIds: [] }] : []),
  ];
}

/** The document as Markdown, for the `?format=md` download. */
export function japaneseMarkdown(doc: JapaneseDocument): string {
  const lines: string[] = [`# ${doc.title}`, ""];
  if (doc.stamp) lines.push(doc.stamp, "");
  if (doc.name) lines.push(`**${doc.name}**`, ...doc.contact, "");
  for (const section of doc.sections) {
    lines.push(`## ${section.heading}`, "");
    for (const block of section.blocks) {
      if (block.kind === "employer") {
        lines.push(`### ${headerLine(block)}`, "");
        if (block.roles) lines.push(block.roles, "");
        continue;
      }
      if (block.kind === "table") {
        const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
        lines.push("| | |", "| --- | --- |", ...block.rows.map((row) => `| **${cell(row.label)}** | ${cell(row.text)} |`), "");
        continue;
      }
      lines.push(block.kind === "bullet" ? `- ${block.text}` : block.text, "");
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/**
 * `職務経歴書_森山健二_20261023.pdf`, the name recruiters' guidance gives a
 * Japanese application file: what it is, whose it is, and the day it is dated.
 * The date is the day it is built, which is the date the document prints.
 */
export function japaneseFilename(kind: RenderKind, nameKanji: string, today: string, extension: string): string {
  const name = nameKanji.replace(/[\s　]+/g, "");
  return `${RENDER_TITLE[kind]}_${name ? `${name}_` : ""}${today.replace(/-/g, "")}.${extension}`;
}

/** The ASCII name sent beside it, for a client that cannot read `filename*` (RFC 6266 §4.3): `Kenji-Moriyama-Rirekisho-2026-10-23.pdf`. */
export function asciiFilename(kind: RenderKind, nameLatin: string, today: string, extension: string): string {
  return documentFilename(kindLabel(kind), nameLatin, today, extension);
}
/**
 * Is a Japanese document written the way its register says? (Issue #117,
 * review issue 5.)
 *
 * Every rule the three Japanese registers state was enforced by the prompt
 * alone, and the review that found it also found English printed in a
 * 職務経歴書: curated skill group names copied as given (E1), and a project's
 * English summary copied into its プロジェクト row (E2). This is the Japanese
 * half of `./language.ts`, and like it, a count rather than a judgement.
 *
 * Two kinds of finding, because two kinds of mistake:
 * - a **defect** is a document no Japanese reader should be sent — 御社, or a
 *   line of English. It is retried once and then refused, exactly as an
 *   English document in Japanese is.
 * - an **advisory** is a register slip the author can see and fix in a word —
 *   a 貴社 where no company is addressed, a full-width digit, a long bullet, a
 *   です・ます bullet. It is stated in the review footer and never blocks.
 */

/**
 * Kana and kanji only. `./language.ts` counts the CJK punctuation and the
 * full-width forms as Japanese too, which is right for asking whether English
 * is English and wrong here: 「Languages：」 is still a line of English.
 */
const KANA_KANJI = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

const LATIN_WORD = /\p{Script=Latin}{2,}/u;

/**
 * What divides one statement from the next inside a line. 、 is not here,
 * because it divides the items of a list, and a list of technologies is Latin
 * by nature.
 */
const STATEMENT_BREAK = /[：。！？　]/u;

/**
 * What divides one run of Latin text from the next inside a statement that
 * holds Japanese: kana, kanji and brackets, full-width or half-width, so an
 * abbreviation and its gloss, 「SaaS（Software as a Service）」, are two terms. E2's row was
 * 「プロジェクト：決済元帳の再構築 Replaced an update-in-place balance table…」:
 * an English sentence after the Japanese name, with an ASCII space, an
 * ideographic one or nothing between them.
 */
const LATIN_RUN_BREAK = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}（）()]+/u;

/**
 * Words used to distinguish English prose from Latin terms. A statement
 * without Japanese needs three Latin words and one of these; a Latin run
 * beside Japanese needs five words and two.
 */
const FUNCTION_WORDS = new Set([
  "a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "by", "for", "from", "with", "into", "over",
  "is", "are", "was", "were", "as", "that", "which",
]);

/** The longest run of Latin words a statement with no Japanese may hold before it is read as an English sentence. */
const MAX_LATIN_WORDS_IN_JAPANESE = 2;

/**
 * Beside kana or kanji, a Latin run is a term until it is sentence-length:
 * 「Software as a Service」 is four words and two function words, E2's summary
 * fourteen and four.
 */
const MIN_SENTENCE_WORDS_BESIDE_JAPANESE = 5;
const MIN_SENTENCE_FUNCTION_WORDS_BESIDE_JAPANESE = 2;

/**
 * A name from code — a function, a column, a file — joined by 「_」 or 「.」:
 * 「TO_DATE」「ALL_TAB_COLUMNS」「report.json」. It is one name, not English
 * words. Split apart, two names of the 「TO_DATE」 kind and one more made five
 * words with 「to」 twice among them, and a Japanese sentence naming SQL
 * functions read as an English one (`docs/06`, 2026-11-04).
 */
const IDENTIFIER = /\p{Script=Latin}[\p{Script=Latin}\d]*(?:[_.][\p{Script=Latin}\d]+)+/gu;

/** The Latin words of a text, a name from code counted as one word and never as a function word. */
const latinWords = (text: string): string[] =>
  (text.replace(IDENTIFIER, " identifier ").match(/\p{Script=Latin}+/gu) ?? []).map((w) =>
    w.toLocaleLowerCase(),
  );

const functionWordCount = (words: readonly string[]): number => words.filter((w) => FUNCTION_WORDS.has(w)).length;

/**
 * The 職務経歴書's bound on a bullet, stated by its register. Counted in code
 * points, which is what a reader counts as characters.
 */
export const MAX_SHOKUMU_BULLET_LENGTH = 120;

/** です・ます体 at the end of a sentence, in the forms an experience bullet would take. */
const DESU_MASU_ENDING = /(?:です|ます|でした|ました|ません|ましょう)[。．.！!]?$/u;

const FULL_WIDTH_DIGIT = /[０-９]/u;

const escaped = (term: string): string => term.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/**
 * Everything a Japanese document is right to print in Latin script: the
 * record's names as it holds them, the titles held, the qualifications, and
 * every technology a fact or a curated skill names. A skill group's NAME is not
 * here. It is the label E1 printed in English, and a label is written in the
 * document's language.
 */
export function latinTerms(spec: RenderSpec, facts: readonly Pick<RenderFact, "technologies">[] = []): string[] {
  const terms = [
    spec.subjectName,
    ...spec.employers.flatMap((e) => [e.name, e.city, ...e.roles.map((r) => r.title)]),
    ...spec.projects.map((p) => p.name),
    ...spec.educations.flatMap((e) => [e.institution, e.faculty, e.degree, e.fieldOfStudy]),
    ...spec.certifications.flatMap((c) => [c.name, c.issuingOrganization, ...c.technologies]),
    ...(spec.curatedSkills ?? []).flatMap((g) => g.skills),
    ...(spec.skillShortlist ?? []),
    ...facts.flatMap((f) => f.technologies),
  ];
  // Longest first, so a name containing a shorter one is removed whole.
  return [...new Set(terms.filter((t): t is string => t !== null && LATIN_WORD.test(t)))].sort((a, b) => b.length - a.length);
}

/** Stands where a recorded term was, so a connector between two of them can be told from one beside prose. */
const TERM_MARK = "\u0001";

/** 「and」「or」 between words or after a comma, or 「&」「/」「,」「・」「、」 beside them, joining two removed terms. */
const TERM_CONNECTOR = new RegExp(
  `${TERM_MARK}(?:(?:(?:\\s*[,、]\\s*|\\s+)(?:and|or)\\s+|\\s*[&/,・、]\\s*)${TERM_MARK})+`,
  "giu",
);

/**
 * The text with the record's terms taken out. Terms joined only by a connector
 * go together: 「React and TypeScript」 is a list of names, not a sentence.
 *
 * A term is taken out only where it stands as a word, not from inside a longer
 * one. Taken from anywhere, a short term cut ordinary words apart: 「TDE」 leaves
 * 「setDefault」 as 「se fault」, 「CI」 leaves 「decision」 as 「de sion」, and
 * each cut is one more Latin word counted against the line.
 */
const withoutTerms = (text: string, terms: readonly string[]): string =>
  terms
    .reduce(
      (t, term) => t.replace(new RegExp(`(?<!\\p{Script=Latin})${escaped(term)}(?!\\p{Script=Latin})`, "giu"), TERM_MARK),
      text.replaceAll(TERM_MARK, " "),
    )
    .replace(TERM_CONNECTOR, TERM_MARK)
    .replaceAll(TERM_MARK, " ");

/**
 * A number's unit, written against it or a space after it (「120ms」「3 TB」),
 * and a capital abbreviation of up to five letters (「RTO」「SLA」): what a row
 * of figures prints in any language, and not a word of English. Taken out only
 * on a line that carries a digit, so a heading in capitals (「ABOUT ME」) is
 * still English.
 */
const FIGURE_LATIN = /(?<=\d ?)\p{Script=Latin}{1,4}(?!\p{Script=Latin})|(?<!\p{Script=Latin})\p{Lu}[\p{Lu}\d]{1,4}(?![\p{Script=Latin}\d])/gu;

const withoutNamesAndFigures = (line: string): string => {
  const names = line.replace(IDENTIFIER, " ");
  return /\d/.test(line) ? names.replace(FIGURE_LATIN, " ") : names;
};

/**
 * A heading or a block written in English, judged one physical line at a
 * time. Either a line has no kana or kanji and a Latin word is left once the record's own terms, and the
 * units and abbreviations of its figures, are taken out (E1: 「Languages」), or one statement inside it is an English sentence:
 * three or more Latin words carrying a function word when the statement holds
 * no Japanese, or a sentence-length run of Latin words beside the Japanese
 * when it does (E2: a Japanese name, then the summary in English).
 */
export function isEnglishLine(text: string, terms: readonly string[]): boolean {
  return withoutTerms(text, terms).split("\n").some((line) => {
    // A line of figures — 「120ms → 40ms」 under a story's table — holds no word, and nor does a name from code.
    if (!KANA_KANJI.test(line) && LATIN_WORD.test(withoutNamesAndFigures(line))) return true;
    return line.split(STATEMENT_BREAK).some((statement) => {
      if (!KANA_KANJI.test(statement)) {
        const words = latinWords(statement);
        return words.length > MAX_LATIN_WORDS_IN_JAPANESE && functionWordCount(words) > 0;
      }
      return statement.split(LATIN_RUN_BREAK).some((run) => {
        const words = latinWords(run);
        return (
          words.length >= MIN_SENTENCE_WORDS_BESIDE_JAPANESE &&
          functionWordCount(words) >= MIN_SENTENCE_FUNCTION_WORDS_BESIDE_JAPANESE
        );
      });
    });
  });
}

export type JapaneseDefect = "onsha" | "english";

/**
 * What makes a Japanese document unfit to offer, or null when nothing this
 * checks does. Headings are checked with the blocks: a heading in English is
 * as much a leak as a line, and the 職務経歴書's own headings are Japanese.
 */
export function japaneseDefect(
  content: RenderContent,
  spec: RenderSpec,
  facts: readonly Pick<RenderFact, "technologies">[] = [],
): JapaneseDefect | null {
  const lines = content.sections.flatMap((s) => [s.heading, ...s.blocks.map((b) => b.text)]);
  // 御社 is the spoken form. No register allows it anywhere.
  if (lines.some((line) => line.includes("御社"))) return "onsha";
  const terms = latinTerms(spec, facts);
  if (lines.some((line) => line.trim() !== "" && isEnglishLine(line, terms))) return "english";
  return null;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/**
 * The sections a register fixes, by the name it gives them. A section the
 * model names itself — a story chapter — is named by its place instead.
 */
const SECTION_NAMES: Partial<Record<RenderSpec["kind"], Record<string, string>>> = {
  rirekisho: { [PROSE_SECTION_KEYS.motivation]: "志望動機・特技・アピールポイントなど", [PROSE_SECTION_KEYS.kibou]: "本人希望欄" },
  shokumu_keirekisho: {
    summary: "経歴要約",
    skills: "活かせるスキル・経験",
    experience: "職務経歴",
    certifications: "保有資格",
    education: "学歴",
    self_pr: "自己PR",
  },
};

/**
 * The register slips in a Japanese document that do not stop it being offered.
 * One sentence per finding and section, said in the review footer, stated the
 * way `rirekishoWarnings` states its own: counts and the register's section
 * names, never render text.
 */
export function japaneseAdvisories(content: RenderContent, spec: RenderSpec): string[] {
  const advisories: string[] = [];
  for (const [i, section] of content.sections.entries()) {
    const texts = [section.heading, ...section.blocks.map((b) => b.text)];
    const name =
      SECTION_NAMES[spec.kind]?.[section.key] ??
      (spec.kind === "shokumu_keirekisho" && isExperienceSectionKey(section.key) ? "職務経歴" : undefined);
    const where = name === undefined ? `section ${i + 1}` : name;
    // The 履歴書's 本人希望欄 is the one cell addressed to the company that
    // receives it, and a tailored 履歴書's 志望動機 is the other: it is written
    // to 貴社 (`docs/06`, 2026-10-26).
    const prose =
      spec.kind === "rirekisho" &&
      (section.key === PROSE_SECTION_KEYS.motivation || section.key === PROSE_SECTION_KEYS.kibou);
    const tailored = prose && Boolean(spec.jobDescription);
    const addressed = prose && (section.key === PROSE_SECTION_KEYS.kibou || tailored);
    if (!addressed && texts.some((t) => t.includes("貴社"))) {
      advisories.push(`貴社 appears in ${where}. Only the 履歴書's 本人希望欄 addresses a company; check the wording before accepting.`);
    }
    // Named by its section and never quoted: the name is the posting's, and
    // no advisory carries it.
    const company = spec.application?.company.trim() ?? "";
    const named = [...company].length >= 2 && texts.some((t) => t.includes(company));
    if (tailored && named) {
      advisories.push(`The company's name appears in ${where}. A 履歴書 calls the company it is sent to 貴社; check the wording before accepting.`);
    }
    // A tailored 職務経歴書 names the company it is sent with nowhere
    // (`docs/06`, 2026-12-09). An employer of the same name is printed from
    // the record, not written, so it is not in these texts.
    if (spec.kind === "shokumu_keirekisho" && Boolean(spec.jobDescription) && named) {
      advisories.push(`The company's name appears in ${where}. A 職務経歴書 names no company it is sent to; check the wording before accepting.`);
    }
    if (texts.some((t) => FULL_WIDTH_DIGIT.test(t))) {
      advisories.push(`Full-width digits in ${where}. Japanese documents write numbers in half-width digits (2024, not ２０２４).`);
    }
    if (spec.kind !== "shokumu_keirekisho") continue;
    const bullets = section.blocks.filter((b) => b.kind === "bullet");
    const long = bullets.filter((b) => [...b.text.trim()].length > MAX_SHOKUMU_BULLET_LENGTH).length;
    if (long > 0) {
      advisories.push(`${plural(long, "bullet", "bullets")} in ${where} ${long === 1 ? "runs" : "run"} over ${MAX_SHOKUMU_BULLET_LENGTH} characters.`);
    }
    if (!isExperienceSectionKey(section.key)) continue;
    const politeEndings = bullets.filter((b) => DESU_MASU_ENDING.test(b.text.trim())).length;
    if (politeEndings > 0) {
      advisories.push(
        `${plural(politeEndings, "bullet", "bullets")} in ${where} ${politeEndings === 1 ? "ends" : "end"} in です・ます. 職務経歴 bullets are written 体言止め.`,
      );
    }
  }
  return advisories;
}

/**
 * The reason a twice-failed generation is marked failed with. Plain, and about
 * the document rather than its content: this reaches the proposal row and the
 * screen, where no render text is shown.
 */
export const JAPANESE_DEFECT_REASON: Record<JapaneseDefect, string> = {
  onsha:
    "The model wrote 御社, the spoken form, in this Japanese document twice, so it was not offered for review. Generate again to retry.",
  english:
    "The model wrote part of this Japanese document in English, twice, so it was not offered for review. Generate again to retry.",
};

/** Where on the record screen a row of the 職務経歴書's own sections is kept. */
const RECORD_SCREEN_SECTION: Record<string, string> = { certifications: "Certifications", education: "Education" };

/**
 * The reason a 職務経歴書 is not generated when a row the record supplies
 * (`withRecordSections`) fails the check, or null when every row passes. No
 * model call can change such a row, so it is checked once, before any, and the
 * reason names the section and row, never its text.
 */
export function recordRowDefectReason(
  sections: readonly RenderSection[],
  spec: RenderSpec,
  facts: readonly Pick<RenderFact, "technologies">[] = [],
): string | null {
  for (const section of sections) {
    for (const [i, block] of section.blocks.entries()) {
      const defect = japaneseDefect({ sections: [{ ...section, blocks: [block] }] }, spec, facts);
      if (defect === null) continue;
      const found = defect === "onsha" ? "contains 御社, the spoken form" : "is in English";
      const name = SECTION_NAMES.shokumu_keirekisho?.[section.key] ?? section.heading;
      return `Row ${i + 1} of ${name} comes from your record and ${found}, so this document was not generated. Correct that entry under ${RECORD_SCREEN_SECTION[section.key] ?? name} on your record, then generate it.`;
    }
  }
  return null;
}

export const MIXED_JAPANESE_DEFECT_REASON =
  "The model returned two Japanese documents with different errors (御社, and a line in English), so neither was offered for review. Generate again to retry.";
