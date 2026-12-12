/**
 * The 職務経歴書 laid out from the record (`docs/specs/shokumu-template.md`):
 * the shaping of what the model wrote, the bullet budget, the computed
 * 技術スタック and the document assembled from a version and today's record.
 * Every entry is INVENTED.
 */
import { describe, expect, it } from "vitest";
import type { RenderSpec } from "~/model/types";
import type { RenderContent } from "~/shared/render-content";
import {
  isLaidOutShokumu,
  isStackItem,
  shapeShokumuContent,
  shokumuBulletBudget,
  techStackRow,
  withTechStacks,
  businessLineWarnings,
} from "~/render/shokumu";
import { assembleJapanese, blockLines, employerRecordRows, japaneseMarkdown, skillsTable, type JapaneseEmployer } from "~/render/japanese";
import { skillKey } from "~/shared/skills";
import { japaneseSentPage } from "~/render/sent-page";

const employer = (id: string, max: number): RenderSpec["employers"][number] => ({
  id,
  name: `株式会社${id}`,
  industry: null,
  startedOn: "2022-04-01",
  endedOn: null,
  businessDescription: null,
  employmentType: "full_time",
  capitalYen: null,
  headcount: null,
  roles: [],
  city: null,
  bullets: { min: 1, max },
});

const SPEC = {
  employers: [employer("a", 2), employer("b", 1)],
  projects: [{ id: "p1", name: "台帳の再構築", employerId: "a", summary: null, summaryJa: null, startedOn: null, endedOn: null }],
};

const block = (id: string, kind: "paragraph" | "bullet" | "row", text: string, factIds: string[] = []) => ({ id, kind, text, factIds });

describe("the bullet budget", () => {
  it("gives the two most recent employers four to six, those between two to four, and old work one or two", () => {
    expect(shokumuBulletBudget(0, null, "2026-12-01")).toEqual({ min: 4, max: 6 });
    expect(shokumuBulletBudget(1, "2026-04-01", "2026-12-01")).toEqual({ min: 4, max: 6 });
    expect(shokumuBulletBudget(2, "2025-03-01", "2026-12-01")).toEqual({ min: 2, max: 4 });
    // Age wins over position.
    expect(shokumuBulletBudget(1, "2016-01-01", "2026-12-01")).toEqual({ min: 1, max: 2 });
  });
});

describe("shaping what the model wrote", () => {
  it("keeps one paragraph and the first bullets up to the budget, in the record's order, and drops what the layout prints itself", () => {
    const written: RenderContent = {
      sections: [
        { key: "self_pr", heading: "x", blocks: [block("1", "paragraph", "自己PRです。")] },
        {
          key: "employer:b",
          heading: "x",
          blocks: [block("2", "paragraph", "業務内容。"), block("3", "bullet", "一つ目"), block("4", "bullet", "二つ目")],
        },
        {
          key: "employer:a",
          heading: "x",
          blocks: [
            block("5", "row", "事業内容：書かれても捨てる"),
            block("6", "bullet", "一つ目"),
            block("7", "paragraph", "業務内容。"),
            block("8", "bullet", "二つ目"),
            block("9", "bullet", "三つ目"),
            block("10", "paragraph", "二つ目の段落は捨てる"),
          ],
        },
        { key: "project:p1", heading: "x", blocks: [block("11", "paragraph", "概要。"), block("12", "bullet", "成果")] },
        { key: "certifications", heading: "保有資格", blocks: [block("13", "row", "捨てる")] },
        { key: "summary", heading: "x", blocks: [block("14", "paragraph", "要約です。")] },
      ],
    };
    const shaped = shapeShokumuContent(written, SPEC);
    expect(shaped.sections.map((s) => [s.key, s.heading])).toEqual([
      ["summary", "経歴要約"],
      ["employer:a", "株式会社a"],
      ["project:p1", "台帳の再構築"],
      ["employer:b", "株式会社b"],
      ["self_pr", "自己PR"],
    ]);
    expect(shaped.sections[1]!.blocks.map((b) => b.text)).toEqual(["業務内容。", "一つ目", "二つ目"]);
    expect(shaped.sections[3]!.blocks.map((b) => b.text)).toEqual(["業務内容。", "一つ目"]);
    expect(isLaidOutShokumu(shaped)).toBe(true);
  });

  it("does not take a version written before the layout for one written by it", () => {
    expect(isLaidOutShokumu({ sections: [{ key: "experience", heading: "職務経歴", blocks: [] }] })).toBe(false);
  });
});

describe("技術スタック", () => {
  const facts = [
    { id: "f1", technologies: ["TypeScript", "Azure", "JSON"] },
    { id: "f2", technologies: ["typescript", "Bicep", "HTTP 503"] },
    { id: "f3", technologies: ["CSV", "DHCP"] },
  ];

  it("lists the technologies the cited facts name, the most-cited first, each once, without formats or protocols", () => {
    const row = techStackRow([block("1", "bullet", "x", ["f1", "f2"]), block("2", "bullet", "y", ["f3"])], facts);
    expect(row?.text).toBe("技術スタック：TypeScript、Azure、Bicep");
    expect(row?.factIds.sort()).toEqual(["f1", "f2"]);
    for (const noise of ["CSV", "JSON", "MIME", "DHCP", "HTTP 503", "503", "QRコード"]) expect(isStackItem(noise), noise).toBe(false);
  });

  it("closes each employer's block, after its projects, and replaces a row the model wrote", () => {
    const content: RenderContent = {
      sections: [
        { key: "summary", heading: "経歴要約", blocks: [block("1", "paragraph", "要約。")] },
        { key: "employer:a", heading: "a", blocks: [block("2", "bullet", "x", ["f1"]), block("3", "row", "技術スタック：Cobol")] },
        { key: "project:p1", heading: "p", blocks: [block("4", "bullet", "y", ["f2"])] },
        { key: "employer:b", heading: "b", blocks: [block("5", "bullet", "z", ["f3"])] },
        { key: "self_pr", heading: "自己PR", blocks: [block("6", "paragraph", "PR。")] },
      ],
    };
    const out = withTechStacks(content, SPEC, facts);
    expect(out.sections.map((s) => s.key)).toEqual(["summary", "employer:a", "project:p1", "employer:b", "self_pr"]);
    expect(out.sections[1]!.blocks.map((b) => b.text)).toEqual(["x"]);
    expect(out.sections[2]!.blocks.at(-1)!.text).toBe("技術スタック：TypeScript、Azure、Bicep");
    // An employer whose facts name nothing a reader counts as a skill gets no row.
    expect(out.sections[3]!.blocks.map((b) => b.text)).toEqual(["z"]);
  });

  it("lists only curated skills once the author has curated them", () => {
    const content: RenderContent = { sections: [{ key: "employer:a", heading: "a", blocks: [block("1", "bullet", "x", ["f1", "f2"])] }] };
    const out = withTechStacks(content, { ...SPEC, curatedSkills: [{ name: "Cloud", nameJa: "クラウド", skills: ["Azure", "Bicep"] }] }, facts);
    expect(out.sections[0]!.blocks.at(-1)!.text).toBe("技術スタック：Azure、Bicep");
  });

  it("matches a versioned tag to the curated name and prints the curated spelling", () => {
    const versioned = [{ id: "v1", technologies: ["Next.js 15", "Kotlin 2.4", "Microsoft 365"] }];
    const content: RenderContent = { sections: [{ key: "employer:a", heading: "a", blocks: [block("1", "bullet", "x", ["v1"])] }] };
    const out = withTechStacks(content, { ...SPEC, curatedSkills: [{ name: "Web", nameJa: "Web", skills: ["Next.js", "Microsoft"] }] }, versioned);
    // Kotlin is not curated, and a product number is part of the name, not a version.
    expect(out.sections[0]!.blocks.at(-1)!.text).toBe("技術スタック：Next.js");
    expect(skillKey("Java 17")).toBe(skillKey("Java"));
    expect(skillKey("Vue 3.4.x")).toBe(skillKey("vue"));
    expect(skillKey("SQL Server 2019")).not.toBe(skillKey("SQL Server"));
  });
});

describe("the document assembled from a laid-out version", () => {
  const record: JapaneseEmployer[] = [
    {
      id: "a",
      nameJa: "株式会社アオゾラ物流",
      nameLatin: null,
      employmentType: "contract",
      startedOn: "2022-04-01",
      endedOn: "2024-09-01",
      roles: [{ title: "バックエンドエンジニア", startedOn: "2022-04-01", endedOn: null }],
      businessLineJa: "中堅の国内向け物流事業者。",
      capitalYen: 50_000_000,
      headcount: 1320,
    },
  ];
  const content: RenderContent = {
    sections: [
      {
        key: "skills",
        heading: "活かせるスキル・経験",
        blocks: [block("1", "row", "バッチ処理の改善"), block("2", "paragraph", "夜間バッチの設計。", ["f1"])],
      },
      { key: "employer:a", heading: "株式会社アオゾラ物流", blocks: [block("3", "paragraph", "精算基盤の開発を担当。"), block("4", "bullet", "6時間から90分に短縮", ["f1"])] },
      { key: "project:p1", heading: "台帳の再構築", blocks: [block("5", "paragraph", "台帳を追記型に再構築。"), block("6", "bullet", "照合を自動化")] },
      { key: "self_pr", heading: "自己PR", blocks: [block("7", "paragraph", "PRです。")] },
    ],
  };
  const doc = assembleJapanese({
    kind: "shokumu_keirekisho",
    content,
    identity: { nameLatin: "Yosuke Aoki", nameKanji: "青木 陽介", email: "a@example.invalid" } as never,
    today: "2026-12-09",
    employers: record,
  });

  it("prints the skills as a table and gathers every employer and project under one 職務経歴 heading", () => {
    expect(doc.sections.map((s) => s.heading)).toEqual(["活かせるスキル・経験", "職務経歴", "自己PR"]);
    expect(doc.sections[0]!.blocks).toEqual([{ kind: "table", rows: [{ label: "バッチ処理の改善", text: "夜間バッチの設計。", factIds: ["f1"] }] }]);
  });

  it("opens each employer with the record's header, 事業内容 and 資本金・従業員数, then the model's text", () => {
    const lines = doc.sections[1]!.blocks.flatMap(blockLines).map((b) => b.text);
    expect(lines).toEqual([
      "株式会社アオゾラ物流（契約社員）　2022年4月～2024年9月",
      "バックエンドエンジニア",
      "事業内容：中堅の国内向け物流事業者。",
      "資本金：5000万円　従業員数：1,320名",
      "精算基盤の開発を担当。",
      "主な実績：",
      "6時間から90分に短縮",
      "プロジェクト：台帳の再構築",
      "台帳を追記型に再構築。",
      "技術的成果：",
      "照合を自動化",
    ]);
  });

  it("gives the screen the table's two cells, keeping each row's text and citations (issue #177)", () => {
    const skills = japaneseSentPage(doc, true).sections[0]!.blocks;
    expect(skills).toEqual([
      { kind: "row", text: "バッチ処理の改善：夜間バッチの設計。", factIds: ["f1"], cells: ["バッチ処理の改善", "夜間バッチの設計。"] },
    ]);
    expect(japaneseSentPage(doc).sections[0]!.blocks[0]).not.toHaveProperty("factIds");
    expect(japaneseSentPage(doc).sections[1]!.blocks.every((b) => !("cells" in b))).toBe(true);
  });

  it("writes the table in Markdown", () => {
    expect(japaneseMarkdown(doc)).toContain("| **バッチ処理の改善** | 夜間バッチの設計。 |");
  });

  it("leaves out the rows the record has nothing for", () => {
    expect(employerRecordRows({ ...record[0]!, businessLineJa: null, capitalYen: null, headcount: 30 })).toEqual([
      { kind: "row", text: "従業員数：30名", factIds: [] },
    ]);
    expect(skillsTable([block("1", "paragraph", "ラベルのない段落")]).rows).toEqual([{ label: "", text: "ラベルのない段落", factIds: [] }]);
  });
});

describe("事業内容 (issue #177)", () => {
  const employer = (over: Partial<RenderSpec["employers"][number]>): RenderSpec["employers"][number] => ({
    id: "e", name: "株式会社アオゾラ物流", industry: null, startedOn: "2022-04-01", endedOn: null,
    businessDescription: "創業以来、物流の未来を切り拓くリーディングカンパニー。", employmentType: "full_time",
    capitalYen: null, headcount: null, roles: [], city: null, ...over,
  });

  it("prints the author's confirmed line, never the stored description", () => {
    const base = { id: "e", nameJa: "株式会社アオゾラ物流", nameLatin: null, employmentType: "full_time" as const, startedOn: "2022-04-01", endedOn: null, roles: [] };
    expect(employerRecordRows({ ...base, businessLineJa: "国内向け物流事業" })).toEqual([{ kind: "row", text: "事業内容：国内向け物流事業", factIds: [] }]);
    expect(employerRecordRows({ ...base, businessLineJa: null })).toEqual([]);
  });

  it("warns, for a 職務経歴書 alone, about each employer with no line", () => {
    const spec = { kind: "shokumu_keirekisho" as const, employers: [employer({ businessLineJa: "国内向け物流事業" }), employer({ id: "f", name: "架空商事株式会社", businessLineJa: "  " })] };
    expect(businessLineWarnings(spec)).toEqual([
      "架空商事株式会社 has no 事業内容 line, so the 職務経歴書 prints none under it. Add one to the employer on the Record.",
    ]);
    expect(businessLineWarnings({ ...spec, kind: "english_resume" })).toEqual([]);
  });

  // Issue #213: one line naming every employer, not one sentence each.
  it("names every employer with no line in one warning", () => {
    const spec = {
      kind: "shokumu_keirekisho" as const,
      employers: [
        employer({ id: "a", name: "架空商事株式会社", businessLineJa: null }),
        employer({ id: "b", name: "株式会社サンプル", businessLineJa: "" }),
        employer({ id: "c", name: "例示工業株式会社", businessLineJa: "国内向け物流事業" }),
      ],
    };
    expect(businessLineWarnings(spec)).toEqual([
      "2 employers have no 事業内容 line, so the 職務経歴書 prints none under them: 架空商事株式会社, 株式会社サンプル. Add one to each employer on the Record.",
    ]);
  });
});
