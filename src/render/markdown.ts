/**
 * Markdown, generated from the same stored `RenderContent` the `.docx` is built
 * from, for on-screen reading and for the `?format=md` download.
 *
 * Assembled on demand and never stored (`docs/03-technical-design.md` §6).
 */
import type { RenderContent, RenderKind } from "~/shared/render-content";
import { documentDate, identityLines, type RenderIdentity } from "./identity";
import { isStoryTable, storyRowCells } from "./story-table";

export function toMarkdown(
  content: RenderContent,
  title: string,
  kind: RenderKind,
  identity: RenderIdentity,
  today: string,
): string {
  const lines: string[] = [`# ${title}`, ""];
  // The same 作成日 and the same identity block the `.docx` carries, from the
  // same source, so the two formats of one version cannot disagree about whose
  // document it is or when it was submitted.
  const stamp = documentDate(kind, today);
  if (stamp) lines.push(stamp, "");
  const header = identityLines(kind, identity);
  if (header.length > 0) lines.push(`**${header[0]}**`, ...header.slice(1), "");
  for (const section of content.sections) {
    if (section.blocks.length === 0) continue;
    lines.push(`## ${section.heading}`, "");
    if (isStoryTable(kind, section.key)) {
      // The story's closing chapters as the tables they are (`./story-table.ts`).
      const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
      lines.push("| | |", "| --- | --- |");
      for (const block of section.blocks) {
        const [label, text] = storyRowCells(block.text);
        lines.push(`| ${label ? `**${cell(label)}**` : ""} | ${cell(text)} |`);
      }
      lines.push("");
      continue;
    }
    for (const block of section.blocks) {
      lines.push(block.kind === "bullet" ? `- ${block.text}` : block.text, "");
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
