/**
 * The career story's anchors and routing chapters as tables (issue #177): one
 * split of each row, and every format setting the same two cells. Every entry
 * is INVENTED.
 */
import { describe, expect, it } from "vitest";
import PizZip from "pizzip";
import type { RenderContent, RenderKind } from "~/shared/render-content";
import { isStoryTable, storyRowCells } from "~/render/story-table";
import { assembleJapanese, japaneseMarkdown, type JapaneseEmployer } from "~/render/japanese";
import { japaneseDocx } from "~/render/japanese-docx";
import { toDocx } from "~/render/docx";
import { toMarkdown } from "~/render/markdown";
import { japaneseSentPage, sentPage } from "~/render/sent-page";

const IDENTITY = {
  nameLatin: "Taro Kakuu",
  nameKanji: "架空 太郎",
  email: "taro@example.invalid",
  resume: { headline: null, city: null, country: null, phone: null, linkedinUrl: null, githubUrl: null, portfolioUrl: null },
};
const EMPLOYERS: JapaneseEmployer[] = [
  {
    id: "emp_1",
    nameJa: "架空ペイ株式会社",
    nameLatin: "Kakuu Pay K.K.",
    employmentType: "contract",
    startedOn: "2089-01-01",
    endedOn: null,
    roles: [{ title: "架空技術者", startedOn: "2089-01-01", endedOn: null }],
  },
];

const row = (id: string, text: string, factIds: string[] = []) => ({ id, kind: "row" as const, text, factIds });

function story(language: "en" | "ja"): RenderContent {
  return {
    sections: [
      { key: "ahead", heading: language === "ja" ? "これから" : "Ahead", blocks: [{ id: "p", kind: "paragraph", text: language === "ja" ? "架空の展望です。" : "An invented outlook.", factIds: [] }] },
      {
        key: "anchors",
        heading: language === "ja" ? "数字の拠り所" : "Anchors",
        blocks: language === "ja"
          ? [row("a1", "架空ペイ株式会社 ｜ 2089年1月～現在、締め処理を5日から2日に短縮", ["f1"]), row("a2", "資格：架空技術者試験")]
          : [row("a1", "Kakuu Pay K.K. | 2089–present; close cut from 5 days to 2", ["f1"]), row("a2", "Certifications: Kakuu Engineer")],
      },
      {
        key: "routing",
        heading: language === "ja" ? "質問の行き先" : "Routing",
        blocks: language === "ja"
          ? [row("r1", "なぜ転職したのですか？｜「架空ペイ株式会社」の章、締め処理の短縮", ["f1"])]
          : [row("r1", "Why did you leave? → The Kakuu Pay chapter, and the close", ["f1"])],
      },
    ],
  };
}

const xmlOf = (bytes: Uint8Array) => new PizZip(bytes).file("word/document.xml")!.asText();
const textOf = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");

describe("a story row's two cells", () => {
  it.each([
    ["架空ペイ株式会社 ｜ 2089年1月～現在", ["架空ペイ株式会社", "2089年1月～現在"]],
    ["Kakuu Pay | 2089–present | 12 people", ["Kakuu Pay", "2089–present | 12 people"]],
    ["Why did you leave? → The Kakuu chapter", ["Why did you leave?", "The Kakuu chapter"]],
    ["資格：架空技術者試験 → 2090年", ["資格", "架空技術者試験 → 2090年"]],
    ["Languages: Japanese, English", ["Languages", "Japanese, English"]],
    ["A row with no divider", ["", "A row with no divider"]],
    ["｜leading bar", ["", "｜leading bar"]],
    ["trailing bar ｜", ["", "trailing bar ｜"]],
  ] as const)("splits %j", (text, cells) => {
    expect(storyRowCells(text)).toEqual(cells);
  });

  it("splits only the story's anchors and routing chapters", () => {
    const kinds: RenderKind[] = ["career_story_en", "career_story_ja"];
    for (const kind of kinds) {
      expect(isStoryTable(kind, "anchors")).toBe(true);
      expect(isStoryTable(kind, "routing")).toBe(true);
      expect(isStoryTable(kind, "ahead")).toBe(false);
    }
    expect(isStoryTable("shokumu_keirekisho", "anchors")).toBe(false);
  });
});

describe("the Japanese story", () => {
  const doc = () => assembleJapanese({ kind: "career_story_ja", content: story("ja"), identity: IDENTITY, today: "2099-01-01", employers: EMPLOYERS });

  it("assembles each closing chapter as one table, its fact ids kept, the routing label column wide", () => {
    const sections = doc().sections;
    expect(sections.find((s) => s.key === "ahead")!.blocks[0]!.kind).toBe("paragraph");
    expect(sections.find((s) => s.key === "anchors")!.blocks).toEqual([
      {
        kind: "table",
        rows: [
          { label: "架空ペイ株式会社", text: "2089年1月～現在、締め処理を5日から2日に短縮", factIds: ["f1"] },
          { label: "資格", text: "架空技術者試験", factIds: [] },
        ],
      },
    ]);
    expect(sections.find((s) => s.key === "routing")!.blocks).toEqual([
      { kind: "table", wide: true, rows: [{ label: "なぜ転職したのですか？", text: "「架空ペイ株式会社」の章、締め処理の短縮", factIds: ["f1"] }] },
    ]);
  });

  it("sets them as Word tables, the label cell shaded and bold, the routing label at half the width", async () => {
    const xml = xmlOf(await japaneseDocx(doc(), IDENTITY));
    const tables = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) ?? [];
    expect(tables).toHaveLength(2);
    expect(textOf(tables[0]!)).toBe("架空ペイ株式会社2089年1月～現在、締め処理を5日から2日に短縮資格架空技術者試験");
    expect(tables[0]).toContain('w:fill="F2F2F2"');
    expect(tables[0]).toContain("<w:b/>");
    const grid = (table: string) => [...table.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((m) => Number(m[1]));
    expect(grid(tables[0]!)[0]).toBeLessThan(grid(tables[0]!)[1]! / 2);
    expect(Math.abs(grid(tables[1]!)[0]! - grid(tables[1]!)[1]!)).toBeLessThanOrEqual(1);
    // Not a paragraph with a bold label any more.
    expect(xml).not.toContain("なぜ転職したのですか？｜");
  });

  it("prints Markdown tables, and gives the page its cells", () => {
    const md = japaneseMarkdown(doc());
    expect(md).toContain("| **なぜ転職したのですか？** | 「架空ペイ株式会社」の章、締め処理の短縮 |");
    const page = japaneseSentPage(doc(), true);
    const routing = page.sections.find((s) => s.heading === "質問の行き先")!;
    expect(routing.blocks).toEqual([
      { kind: "row", text: "なぜ転職したのですか？：「架空ペイ株式会社」の章、締め処理の短縮", factIds: ["f1"], cells: ["なぜ転職したのですか？", "「架空ペイ株式会社」の章、締め処理の短縮"] },
    ]);
  });
});

describe("the English story", () => {
  it("sets its closing chapters as Word tables and leaves the prose as paragraphs", async () => {
    const xml = xmlOf(await toDocx(story("en"), "Career story (English)", "career_story_en", IDENTITY, "2099-01-01"));
    const tables = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) ?? [];
    expect(tables).toHaveLength(2);
    expect(textOf(tables[0]!)).toBe("Kakuu Pay K.K.2089–present; close cut from 5 days to 2CertificationsKakuu Engineer");
    expect(textOf(tables[1]!)).toBe("Why did you leave?The Kakuu Pay chapter, and the close");
    expect(textOf(xml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, ""))).toContain("An invented outlook.");
  });

  it("prints Markdown tables, and gives the page its cells", () => {
    const md = toMarkdown(story("en"), "Career story (English)", "career_story_en", IDENTITY, "2099-01-01");
    expect(md).toContain("| | |\n| --- | --- |\n| **Kakuu Pay K.K.** | 2089–present; close cut from 5 days to 2 |\n| **Certifications** | Kakuu Engineer |");
    expect(md).toContain("An invented outlook.");
    const page = sentPage("career_story_en", story("en"), IDENTITY, "2099-01-01");
    expect(page.sections[0]!.blocks[0]).not.toHaveProperty("cells");
    expect(page.sections[2]!.blocks[0]!.cells).toEqual(["Why did you leave?", "The Kakuu Pay chapter, and the close"]);
  });

  it("leaves rows of any other kind as they were", async () => {
    const page = sentPage("english_resume", story("en"), IDENTITY, "2099-01-01");
    expect(page.sections.flatMap((s) => s.blocks).some((b) => "cells" in b)).toBe(false);
  });
});
