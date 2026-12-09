/**
 * 職務経歴書 — the spec, and the parts of the register a reader downstream
 * depends on.
 *
 * The register itself is prose sent to a model, and no test can assert that
 * prose produced a good document. What CAN be asserted is the handful of things
 * something else in the codebase reads, where the register drifting apart from
 * that reader is silent:
 *
 *   - the section keys `npm run measure` and `npm run check:attribution` look
 *     under: one per employer, keyed by its id, as the résumé's are;
 *   - the paragraph-then-bullets shape and the budget `shapeShokumuContent`
 *     cuts to;
 *   - what the record prints and the model must not write.
 *
 * The same reasoning as `tests/prompt.test.ts`: a value can pass the type check
 * all the way to the model and still never arrive.
 */
import { describe, expect, it } from "vitest";
import { RENDER_DEFINITIONS } from "~/render/spec";
import { REQUIRED_PROFILE_FIELDS } from "~/render/rirekisho";
import { EXPERIENCE_SECTION as MEASURED_SECTION } from "~/render/metrics";
import { EXPERIENCE_SECTION as ATTRIBUTED_SECTION } from "~/render/attribution";
import { capitalInJapanese } from "~/model/generate";
import { documentDate, isDated } from "~/render/identity";
import { nameInLanguage } from "~/server/services/render";
import { checkAttribution, copiedPairs, copyIsPermitted, experienceGroups } from "~/render/attribution";
import { experienceBullets, measureBullets } from "~/render/metrics";
import type { RenderContent } from "~/shared/render-content";
import { RENDER_KINDS } from "~/shared/render-content";
import { leavesOutEducation } from "~/shared/education";
import { CERTIFICATIONS_SECTION, EDUCATION_SECTION, SHOKUMU_PROJECT_PREFIX } from "~/render/shokumu";
import { EMPLOYER_CHAPTER_PREFIX } from "~/render/chapters";

const definition = RENDER_DEFINITIONS.shokumu_keirekisho;

describe("the 職務経歴書 spec", () => {
  it("is buildable, and its register is not empty", () => {
    // This asserted the refusal until 2026-09-12, exactly as the 履歴書's did:
    // `buildable` was false and the register was `""`, and the pair was the
    // guard against spending a generation on an empty prompt. The flip inverts
    // the guard rather than retiring it — the two move together, both ways.
    expect(definition.buildable).toBe(true);
    expect(definition.register.trim()).not.toBe("");
  });

  it("reads newest first, which the 履歴書 does not", () => {
    // 逆編年体. Asserted against the 履歴書 rather than alone, because the
    // interesting property is that two Japanese renders read in OPPOSITE
    // directions off one record — which is what `inDocumentOrder` exists for.
    expect(definition.chronology).toBe("newest_first");
    expect(RENDER_DEFINITIONS.rirekisho.chronology).toBe("oldest_first");
  });

  it("blocks generation on a kanji name and asks for no restricted PII", () => {
    expect(definition.requiredProfileFields).toEqual(["familyNameKanji", "givenNameKanji"]);
    // `docs/04` §3.2: 生年月日, 現住所 and 連絡先 are the 履歴書's alone. This
    // render is submitted alongside one and needs none of them. Asserted as a
    // difference from the 履歴書's list, so that a field added there cannot be
    // copied here by reflex.
    const restricted = REQUIRED_PROFILE_FIELDS.filter(
      (field) => !definition.requiredProfileFields.includes(field),
    );
    expect(restricted).toContain("dateOfBirth");
    expect(restricted).toContain("phone");
    expect(restricted).toContain("address");
    expect(restricted).toContain("postalCode");
  });
});

describe("the register's contract with the rest of the codebase", () => {
  it("writes each employer's body under the key both instruments read", () => {
    // `metrics.ts` and `attribution.ts` read an employer's bullets from a
    // section keyed by its id, as the résumé and the stories write them. A
    // register writing them under some other key would measure as zero
    // bullets and check as zero groups (`docs/specs/shokumu-template.md`).
    expect(MEASURED_SECTION).toBe(ATTRIBUTED_SECTION);
    expect(definition.register).toContain(`key "${EMPLOYER_CHAPTER_PREFIX}<id>"`);
    expect(definition.register).toContain(`key "${SHOKUMU_PROJECT_PREFIX}<id>"`);
  });

  it("states the paragraph-then-bullets shape the layout keeps, and the budget it cuts to", () => {
    // `shapeShokumuContent` keeps one paragraph and the bullets up to the
    // employer's budget, the ones written first. A register that did not say
    // so would lose the bullets the model meant most.
    expect(definition.register).toContain('ONE "paragraph"');
    expect(definition.register).toContain("bullet budget");
    expect(definition.register).toContain("lead with what matters most");
  });

  it("names every section it claims to write", () => {
    for (const key of ["summary", "skills", "self_pr"]) {
      expect(definition.register, `${key} is not named`).toContain(`"${key}"`);
    }
  });

  it("asks for no section for 保有資格 or 学歴", () => {
    // Issue #117. The renderer writes both (`src/render/shokumu.ts`); a
    // register still listing their keys would have the model write a copy
    // that `withRecordSections` throws away.
    expect(definition.register).not.toContain(`"${CERTIFICATIONS_SECTION}"`);
    expect(definition.register).not.toContain(`"${EDUCATION_SECTION}"`);
  });

  it("leaves 事業内容, 資本金, 従業員数 and 技術スタック to the record", () => {
    // The layout prints all four from the record and computes the last; a
    // register still asking for them would have the model write rows the
    // layout never reads (`docs/specs/shokumu-template.md`).
    expect(definition.register).toContain("事業内容, 資本金, 従業員数 and 技術スタック are all printed from the record. Write none of them");
    expect(definition.register).not.toContain("never convert the yen figure yourself");
  });

  it("keeps the screening rules: no account of the author's own mistakes, and Japanese terms", () => {
    expect(definition.register).toContain("does not recount the author's own mistakes");
    expect(definition.register).toContain("エスカレーション");
  });

  it("is the flat register, stated against the résumé rather than alone", () => {
    // S10's acceptance is a comparison — "not the impact-maximising register of
    // the English résumé, from the same underlying facts" — so the register
    // makes the comparison explicitly instead of hoping flatness is inferred.
    expect(definition.register).toContain("体言止め");
    expect(definition.register).toContain("English résumé");
    expect(RENDER_DEFINITIONS.english_resume.register).toContain("past-tense action verb");
  });

  it("drops lower secondary, as the timeline's chip says", () => {
    expect(leavesOutEducation("shokumu_keirekisho", "secondary_lower")).toBe(true);
    for (const level of ["secondary_upper", "vocational", "tertiary", "postgraduate", null] as const) {
      expect(leavesOutEducation("shokumu_keirekisho", level), String(level)).toBe(false);
    }
  });
});

describe("資本金, as a 職務経歴書 writes it", () => {
  it("writes a round 万 figure in 万円", () => {
    expect(capitalInJapanese(4_000_000)).toBe("400万円");
    expect(capitalInJapanese(10_000)).toBe("1万円");
    expect(capitalInJapanese(99_990_000)).toBe("9999万円");
  });

  it("writes 億 where 万 would run to five digits", () => {
    expect(capitalInJapanese(100_000_000)).toBe("1億円");
    expect(capitalInJapanese(150_000_000)).toBe("1億5000万円");
    expect(capitalInJapanese(30_000_000_000)).toBe("300億円");
  });

  it("writes a figure that does not divide into 万 out in full", () => {
    // Rounding a published capital figure to the nearest 万円 would be a
    // misstatement of a number a reader can look up, not a formatting choice.
    expect(capitalInJapanese(12_345)).toBe("12345円");
    expect(capitalInJapanese(4_000_001)).toBe("4000001円");
  });

  it("does not invent a reading for a figure that is not one", () => {
    expect(capitalInJapanese(0)).toBe("0円");
    expect(capitalInJapanese(-4_000_000)).toBe("-4000000円");
  });
});

describe("the 作成日", () => {
  it("is stamped on the 職務経歴書 and on nothing else", () => {
    // The 履歴書 is dated too, but stamps its own date into a template cell
    // rather than taking one from here. The English résumé is deliberately
    // undated: it is read months after it is written.
    const dated = RENDER_KINDS.filter(isDated);
    expect(dated).toEqual(["shokumu_keirekisho"]);
  });

  it("writes the date the way a Japanese document writes it", () => {
    // No leading zeros, and 現在: the document is true as of that day (issue #117).
    expect(documentDate("shokumu_keirekisho", "2026-08-11")).toBe("2026年8月11日現在");
    expect(documentDate("shokumu_keirekisho", "2026-09-12")).toBe("2026年9月12日現在");
  });

  it("gives an undated kind nothing rather than a blank line", () => {
    expect(documentDate("english_resume", "2026-09-12")).toBeNull();
    expect(documentDate("rirekisho", "2026-09-12")).toBeNull();
  });
});

/**
 * The register describes a section shape in prose, and two instruments read
 * that shape. This asserts the shape the register asks for actually survives
 * both of them, on a document built the way the register says to build one.
 *
 * It is not a test of the model. It is a test that the instructions are
 * satisfiable — that a document obeying them groups one employer per group,
 * measures only its outcome bullets, and reports no attribution finding. The
 * failure it exists to catch is a register rewritten into a shape the readers
 * quietly return nothing for.
 */
const EMPLOYERS = [
  {
    id: "emp_a",
    names: ["架空商事株式会社"],
    // What the entity lists give, so the copied rows below have a source. The
    // 資本金 arrives already written the way the document writes it, which is
    // how the register receives it too.
    copy: [
      { field: "事業内容" as const, value: "架空の受託開発。" },
      { field: "資本金" as const, value: "1200万円" },
      { field: "従業員数" as const, value: "18" },
      { field: "プロジェクト" as const, value: "備品貸出システム" },
    ],
  },
  { id: "emp_b", names: ["有限会社山田製作所"], copy: [] },
];

const block = (kind: string, text: string, factIds: string[] = []) => ({ kind, text, factIds });

/** One 職務経歴 section, written the way SHOKUMU_REGISTER says to write one. */
const SHOKUMU: RenderContent = {
  sections: [
    {
      key: "summary",
      heading: "経歴要約",
      blocks: [{ id: "blk_1", ...block("paragraph", "経歴の要約です。", ["fct_1"]) }],
    },
    {
      key: "experience",
      heading: "職務経歴",
      blocks: [
        // Employer A: heading, two copied rows, a project, its bullets, the stack.
        { id: "blk_2", ...block("paragraph", "架空商事株式会社　2024年10月〜2025年3月　フルスタック開発者") },
        { id: "blk_3", ...block("row", "事業内容：架空の受託開発。") },
        { id: "blk_4", ...block("row", "資本金：1200万円　従業員数：18名") },
        { id: "blk_5", ...block("row", "プロジェクト：備品貸出システム") },
        { id: "blk_6", ...block("row", "技術的成果：") },
        { id: "blk_7", ...block("bullet", "社内向け備品貸出システムを単独で設計・実装", ["fct_1", "fct_2"]) },
        { id: "blk_8", ...block("row", "技術スタック：TypeScript、PostgreSQL", ["fct_2"]) },
        // Employer B: no projects, so its bullets sit under 主な実績.
        { id: "blk_9", ...block("paragraph", "有限会社山田製作所　2023年4月〜2024年9月") },
        { id: "blk_10", ...block("row", "主な実績：") },
        { id: "blk_11", ...block("bullet", "月次集計の所要時間を8分から30秒へ短縮", ["fct_3"]) },
      ],
    },
    {
      key: "education",
      heading: "学歴",
      blocks: [{ id: "blk_12", ...block("row", "架空大学　情報工学科　2016年4月入学〜2020年3月卒業") }],
    },
  ],
} as RenderContent;

const RECORD = {
  employers: EMPLOYERS,
  facts: [
    { id: "fct_1", employerId: "emp_a" },
    { id: "fct_2", employerId: "emp_a" },
    { id: "fct_3", employerId: "emp_b" },
  ],
};

describe("a document written the way the register says", () => {
  it("groups one employer per group, rows and all", () => {
    // The rows between the heading and the bullets must NOT split the group.
    // Only a second `paragraph` would, which is why the register forbids one.
    const groups = experienceGroups(SHOKUMU, EMPLOYERS);
    expect(groups.map((g) => g.employerId)).toEqual(["emp_a", "emp_b"]);
    expect(groups[0]!.blocks.map((b) => b.id)).toEqual([
      "blk_3",
      "blk_4",
      "blk_5",
      "blk_6",
      "blk_7",
      "blk_8",
    ]);
  });

  it("reports no attribution finding, and checks something while doing so", () => {
    // A report of nothing against nothing is not a pass, so the denominators
    // are asserted too.
    const report = checkAttribution(SHOKUMU, RECORD);
    expect(report.findings).toEqual([]);
    expect(report.groups).toBe(2);
    expect(report.resolvedGroups).toBe(2);
    expect(report.factReferencesChecked).toBeGreaterThan(0);
  });

  it("measures the outcome bullets and none of the rows", () => {
    // 事業内容, 資本金, the プロジェクト line, the labels and 技術スタック are
    // rows, so the mean length is the mean of the OUTCOMES rather than of the
    // scaffolding around them.
    const measured = measureBullets(experienceBullets(SHOKUMU));
    expect(measured.bullets).toBe(2);
    expect(measured.factReferences).toBe(3);
    expect(measured.multiFactBullets).toBe(1);
  });

  it("catches a fact placed under the wrong employer's heading", () => {
    // The invariant the structure exists to keep checkable. Without the
    // one-paragraph rule this finding would be an `unresolved-heading` instead,
    // and the misfiling would go unreported.
    const misfiled = {
      sections: SHOKUMU.sections.map((section) =>
        section.key !== "experience"
          ? section
          : {
              ...section,
              blocks: section.blocks.map((b) =>
                b.id === "blk_11" ? { ...b, factIds: ["fct_1"] } : b,
              ),
            },
      ),
    } as RenderContent;
    const report = checkAttribution(misfiled, RECORD);
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]).toMatchObject({
      invariant: "misfiled-fact",
      blockId: "blk_11",
      factId: "fct_1",
      headingEmployerId: "emp_b",
      factEmployerId: "emp_a",
    });
  });
  it("passes the copied rows only because the record gives them", () => {
    // The clean case above would also be clean if invariant 4 checked nothing,
    // so this asserts the rows are actually reaching it. Take the source away
    // and the same document stops passing.
    const sourceless = {
      facts: RECORD.facts,
      employers: EMPLOYERS.map((e) => ({ ...e, copy: [] })),
    };
    const report = checkAttribution(SHOKUMU, sourceless);
    expect(report.findings.map((f) => f.field)).toEqual([
      "事業内容",
      "資本金",
      "従業員数",
      "プロジェクト",
    ]);
    expect(report.findings.every((f) => f.invariant === "uncited-copy")).toBe(true);
  });

  it("catches a 事業内容 the record never gave — the fault no fact id can show", () => {
    // The first 職務経歴書 ever generated filled in three of these with the
    // employer's `industry`, which belongs in the heading, while every
    // employer's description was empty (`docs/06`, 2026-09-12). A real value in
    // the wrong field, not an invented one — and the row carries no fact ids by
    // design, so invariants 1 to 3 saw nothing and reported clean.
    const invented = {
      sections: SHOKUMU.sections.map((section) =>
        section.key !== "experience"
          ? section
          : {
              ...section,
              blocks: section.blocks.map((b) =>
                b.id === "blk_3" ? { ...b, text: "事業内容：精密機器卸売業" } : b,
              ),
            },
      ),
    } as RenderContent;
    const report = checkAttribution(invented, RECORD);
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]).toMatchObject({
      invariant: "uncited-copy",
      blockId: "blk_3",
      headingEmployerId: "emp_a",
      field: "事業内容",
      factId: null,
    });
  });

  it("reads both labels off a row that carries two", () => {
    expect(copiedPairs("資本金：1200万円　従業員数：18名")).toEqual([
      { field: "資本金", value: "1200万円　" },
      { field: "従業員数", value: "18名" },
    ]);
    // 技術スタック is assembled from facts, not copied, and must not be checked
    // against a list that was never going to hold it.
    expect(copiedPairs("技術スタック：TypeScript、PostgreSQL")).toEqual([]);
  });

  it("allows the two departures the register itself writes in", () => {
    const permitted = EMPLOYERS[0]!.copy;
    // 従業員数 is recorded as a number and written with 名 after it.
    expect(copyIsPermitted({ field: "従業員数", value: "18名" }, permitted)).toBe(true);
    expect(copyIsPermitted({ field: "従業員数", value: "180名" }, permitted)).toBe(false);
    // プロジェクト may carry the summary the list gives after the name.
    expect(
      copyIsPermitted({ field: "プロジェクト", value: "備品貸出システム　社内向け" }, permitted),
    ).toBe(true);
    // 事業内容 is copied whole. A guess that merely sits inside the real
    // description is the fault, not a pass.
    expect(copyIsPermitted({ field: "事業内容", value: "架空の受託開発。" }, permitted)).toBe(true);
    expect(copyIsPermitted({ field: "事業内容", value: "受託開発" }, permitted)).toBe(false);
  });
  it("names an employer in the language the document is written in", () => {
    // The first 職務経歴書 headed all four employers with their Latin names
    // while the record held 株式会社… for every one (`docs/06`, 2026-09-12).
    // An employer's 日本語 name is NOT NULL and its Latin name optional, so the
    // Japanese document always has the name it wants.
    expect(nameInLanguage("ja", "株式会社架空商事", "Kakuu Trading")).toBe("株式会社架空商事");
    expect(nameInLanguage("en", "株式会社架空商事", "Kakuu Trading")).toBe("Kakuu Trading");
  });

  it("falls back both ways rather than leaving a thing unnamed", () => {
    // An employer recorded under one name only still gets a heading, and a
    // project whose 日本語 name is absent keeps its default one.
    expect(nameInLanguage("en", "株式会社架空商事", null)).toBe("株式会社架空商事");
    expect(nameInLanguage("ja", null, "備品貸出システム")).toBe("備品貸出システム");
  });
});
