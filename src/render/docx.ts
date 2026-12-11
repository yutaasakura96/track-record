/**
 * `.docx` assembly (`docs/03-technical-design.md` §6).
 *
 * Assembled from the stored `RenderContent` on each download and NEVER stored.
 * A failure here fails the download and leaves the stored content untouched —
 * a bad build can never destroy a good document.
 *
 * PRD §8 rates a `.docx` that will not open in Word as as severe as data loss.
 * No automated test can judge that; opening every generated file in real
 * Microsoft Word is release-blocking checklist item 1 (`docs/11` §3).
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  sectionMarginDefaults,
  sectionPageSizeDefaults,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import type { RenderContent, RenderKind } from "~/shared/render-content";
import { documentFilename, kindLabel, tokyoDay } from "./filename";
import { documentAuthor, documentDate, identityLines, isDated, type RenderIdentity } from "./identity";
import { isStoryTable, storyRowCells } from "./story-table";

export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function toDocx(
  content: RenderContent,
  title: string,
  kind: RenderKind,
  identity: RenderIdentity,
  today: string,
): Promise<Uint8Array> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: title, bold: true, size: 32 })],
      spacing: { after: 120 },
    }),
  ];

  // A dated Japanese application document puts the 作成日 and 氏名 together in
  // the top right corner; an undated one reads as a draft. Which kinds are
  // dated, and therefore right-aligned, is decided in `./identity.ts`.
  const align = isDated(kind) ? AlignmentType.RIGHT : AlignmentType.CENTER;
  const stamp = documentDate(kind, today);
  if (stamp) {
    children.push(
      new Paragraph({
        alignment: align,
        children: [new TextRun({ text: stamp, size: 20 })],
        spacing: { after: 40 },
      }),
    );
  }

  // The identity block — the only content not written from facts. See
  // `./identity.ts` for why the renderer writes it and the model does not.
  const [name, ...contact] = identityLines(kind, identity);
  if (name) {
    children.push(
      new Paragraph({
        alignment: align,
        children: [new TextRun({ text: name, bold: true, size: 26 })],
        spacing: { after: contact.length > 0 ? 40 : 240 },
      }),
    );
  }
  // One paragraph a line: the résumé's headline and its contact line are two
  // lines (`identityLines` joins each line's parts), every other kind has one.
  contact.forEach((line, index) => {
    children.push(
      new Paragraph({
        alignment: align,
        children: [new TextRun({ text: line, size: 20 })],
        spacing: { after: index === contact.length - 1 ? 240 : 40 },
      }),
    );
  });

  for (const section of content.sections) {
    if (section.blocks.length === 0) continue;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: [new TextRun({ text: section.heading.toUpperCase(), bold: true, size: 22 })],
        spacing: { before: 240, after: 120 },
      }),
    );
    if (isStoryTable(kind, section.key)) {
      children.push(storyTableFor(section.key, section.blocks), new Paragraph({ spacing: { after: 80 }, children: [] }));
      continue;
    }
    for (const block of section.blocks) {
      children.push(
        new Paragraph({
          ...(block.kind === "bullet" ? { bullet: { level: 0 } } : {}),
          children: [new TextRun({ text: block.text, size: 22 })],
          spacing: { after: 80 },
        }),
      );
    }
  }

  // Without these, `docProps/core.xml` carries the library's `Un-named`
  // placeholder — a file whose properties disown its author (issue #7).
  const author = documentAuthor(kind, identity);
  const document = new Document({
    title,
    ...(author ? { creator: author, lastModifiedBy: author } : {}),
    sections: [{ children }],
  });
  // `toBuffer` returns a Uint8Array-compatible buffer; the Worker hands it
  // straight to the response body without ever writing it anywhere.
  return new Uint8Array(await Packer.toBuffer(document));
}

/**
 * A story's anchors or routing chapter as a two-column table, each row split
 * into what it is about and what it says (`./story-table.ts`). The routing
 * table's label is a question, and gets half the width.
 */
function storyTableFor(key: string, blocks: readonly { text: string }[]): Table {
  // The page this file is set on is the library's default, so its measures are too.
  const width = sectionPageSizeDefaults.WIDTH - sectionMarginDefaults.LEFT - sectionMarginDefaults.RIGHT;
  const label = key === "routing" ? width / 2 : 2_600;
  const border = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const margins = { top: 80, bottom: 80, left: 100, right: 100 };
  const cell = (text: string, size: number, bold: boolean, shaded: boolean) =>
    new TableCell({
      width: { size, type: WidthType.DXA },
      borders,
      margins,
      verticalAlign: VerticalAlign.TOP,
      ...(shaded ? { shading: { type: ShadingType.CLEAR, color: "auto", fill: "F2F2F2" } } : {}),
      children: [new Paragraph({ children: [new TextRun({ text, size: 22, bold })] })],
    });
  return new Table({
    width: { size: width, type: WidthType.DXA },
    columnWidths: [label, width - label],
    rows: blocks.map((block) => {
      const [left, right] = storyRowCells(block.text);
      return new TableRow({ cantSplit: true, children: [cell(left, label, true, true), cell(right, width - label, false, false)] });
    }),
  });
}

/**
 * `Kenji-Moriyama-Career-Story-EN-2026-08-12.md` — named for its author and
 * dated, so a downloaded file names its own vintage (`documentFilename`).
 */
export function downloadFilename(kind: string, nameLatin: string, extension: string, date: Date): string {
  return documentFilename(kindLabel(kind), nameLatin, tokyoDay(date), extension);
}
