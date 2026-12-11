/**
 * The career story's two closing chapters as tables (issue #177).
 *
 * The story register asks for "anchors" and "routing" as rows (`./spec.ts`,
 * `./chapters.ts`), and every file printed them as paragraphs: a label and its
 * values run together with ` · `, `｜` or `→`, a wall of text where the reader
 * wanted a table. This module is where a row becomes two cells — what the row
 * is about, and what it says — for the `.docx`, the PDF, the Markdown and the
 * page alike.
 *
 * **Split when the document is assembled, never stored.** The row's text is
 * what the model wrote and what the version keeps; the cells are a reading of
 * it, so a story accepted before this module existed sets as a table too, and
 * nothing is rewritten. Nothing is added or dropped either: the two cells
 * together are the row's text, less the one separator between them.
 */
import type { RenderKind } from "~/shared/render-content";

/** The chapters the register writes as rows (`./chapters.ts`). */
export const STORY_TABLE_KEYS: readonly string[] = ["anchors", "routing"];

/** Is this section of this kind one of the story's tables? */
export const isStoryTable = (kind: RenderKind, key: string) =>
  (kind === "career_story_en" || kind === "career_story_ja") && STORY_TABLE_KEYS.includes(key);

/**
 * The bar the register asks a row to divide its label from its values with,
 * full-width or ASCII: written on purpose, so it wins wherever it falls.
 */
const BAR = /\s*[｜|]\s*/u;

/**
 * What a row written before the bar was asked for divides itself with: an
 * arrow (`question → chapter`) or a colon (`label：values`). The earliest one
 * wins, so a colon or an arrow inside the values stays there.
 */
const FALLBACK = /\s*(?:→|->|：|:\s)\s*/u;

/**
 * One row as its two cells: `[label, text]`. A row with no separator at all is
 * all text and no label, as a skills paragraph with no label above it is
 * (`./japanese.ts`, `skillsTable`). Only the first separator divides: anything
 * after it, a second bar included, is the row's values as written.
 */
export function storyRowCells(text: string): [string, string] {
  const trimmed = text.trim();
  const bar = BAR.exec(trimmed);
  const at = bar ?? FALLBACK.exec(trimmed);
  if (!at || at.index === 0) return ["", trimmed];
  const rest = trimmed.slice(at.index + at[0].length).trim();
  if (rest === "") return ["", trimmed];
  return [trimmed.slice(0, at.index).trim(), rest];
}
