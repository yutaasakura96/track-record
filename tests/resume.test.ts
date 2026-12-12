/**
 * The English résumé's layout (issue #107): the model's summary and bullets,
 * set into a document whose every other line is read from the record.
 *
 * Pure: no database and no model. The route that reads the record and serves
 * the file is covered in `renders.test.ts`; what is asserted here is what the
 * file says given a version and a record.
 */
import { describe, expect, it } from "vitest";
import PizZip from "pizzip";
import { buildGenerationPrompt, parseGeneratedRender, readShortened, repairResumeBounds, type LineToShorten } from "~/model/generate";
import { ModelUnavailableError, type RenderFact, type RenderSpec } from "~/model/types";
import {
  assembleResume,
  bulletBudget,
  incompleteJobHeaders,
  incompleteJobHeadersMessage,
  monthSpan,
  projectKey,
  resumeFilename,
  resumeMarkdown,
  resumeSentPage,
  rankedSkills,
  resumeOverLimit,
  resumeSkills,
  shapeResumeContent,
  skillsSectionPage,
  ResumeAssemblyError,
  ResumeJobHeaderError,
  ResumeLanguageError,
  validateResumeBounds,
  validateResumeEditShape,
  withResumeTechnologies,
  RESUME_TECHNOLOGIES_CAP,
  type ResumeRecord,
} from "~/render/resume";
import { resumeDocx } from "~/render/resume-docx";
import { employerChapterKey } from "~/render/chapters";
import { RENDER_DEFINITIONS } from "~/render/spec";
import { studiedText } from "~/shared/education";
import type { RenderContent } from "~/shared/render-content";

const TODAY = "2026-10-18";

type Employer = RenderSpec["employers"][number];

const employer = (over: Partial<Employer> = {}): Employer => ({
  id: "emp_now",
  name: "Harbourline Systems Inc.",
  industry: "情報通信業",
  employmentType: "full_time",
  startedOn: "2024-01-01",
  endedOn: null,
  businessDescription: null,
  capitalYen: null,
  headcount: null,
  roles: [{ title: "Staff Engineer", startedOn: "2024-01-01", endedOn: null }],
  city: "Osaka",
  ...over,
});

const RECORD: ResumeRecord = {
  employers: [
    employer(),
    employer({
      id: "emp_before",
      name: "Pinecrest Retail K.K.",
      startedOn: "2019-07-01",
      endedOn: "2023-12-01",
      city: "Tokyo",
      roles: [
        { title: "Tech Lead", startedOn: "2021-04-01", endedOn: "2023-12-01" },
        { title: "Senior Engineer", startedOn: "2019-07-01", endedOn: "2021-03-01" },
      ],
    }),
  ],
  projects: [
    { id: "prj_oss", name: "tategaki-js", employerId: null, summary: "A vertical text library.", summaryJa: null, startedOn: "2020-05-01", endedOn: null },
    { id: "prj_work", name: "Ledger rebuild", employerId: "emp_before", summary: null, summaryJa: null, startedOn: null, endedOn: null },
  ],
  educations: [
    {
      id: "edu_high",
      institution: "Kitanomori High School",
      faculty: "普通科",
      degree: null,
      fieldOfStudy: null,
      startedOn: "2008-04-01",
      endedOn: "2011-03-01",
      outcome: "graduated",
      level: "secondary_upper",
    },
    {
      id: "edu_uni",
      institution: "Seaside Institute of Technology",
      faculty: "工学部 情報工学科",
      degree: "Bachelor of Engineering",
      fieldOfStudy: "Computer Science",
      startedOn: "2011-04-01",
      endedOn: "2015-03-01",
      outcome: "graduated",
      level: "tertiary",
    },
  ],
  certifications: [
    { id: "crt_k8s", name: "Certified Kubernetes Administrator", issuingOrganization: "CNCF", issuedOn: "2025-02-01", expiresOn: "2027-02-01", kind: "technical", technologies: [] },
    { id: "crt_old", name: "Cloud Associate", issuingOrganization: "Vendor", issuedOn: "2019-03-01", expiresOn: "2022-03-01", kind: "technical", technologies: [] },
    { id: "crt_lang", name: "TOEIC Listening & Reading 900", issuingOrganization: "IIBC", issuedOn: "2018-11-01", expiresOn: null, kind: "language", technologies: [] },
    { id: "crt_drive", name: "Ordinary driving licence", issuingOrganization: "Police", issuedOn: "2012-08-01", expiresOn: null, kind: "other", technologies: [] },
    { id: "crt_sec", name: "Information Security Exam", issuingOrganization: "IPA", issuedOn: "2016-06-01", expiresOn: null, kind: "technical", technologies: [] },
  ],
  skills: [
    { name: "Languages", skills: ["Go", "TypeScript"] },
    { name: "Data", skills: ["PostgreSQL"] },
  ],
};

const IDENTITY = {
  nameLatin: "Mika Tanabe",
  nameKanji: "田辺 美香",
  email: "mika@example.com",
  resume: { headline: null, city: null, country: null, phone: null, linkedinUrl: null, githubUrl: null, portfolioUrl: null },
};

const block = (id: string, text: string, kind: "paragraph" | "bullet" = "bullet") => ({ id, kind, text, factIds: [] });

const CONTENT: RenderContent = {
  sections: [
    { key: "summary", heading: "Summary", blocks: [block("b1", "Platform engineer who ships.", "paragraph")] },
    { key: employerChapterKey("emp_now"), heading: "Harbourline Systems Inc.", blocks: [block("b2", "Cut deploys to 5 minutes.")] },
    { key: employerChapterKey("emp_before"), heading: "Pinecrest Retail K.K.", blocks: [block("b3", "Raised conversion 9%.")] },
    { key: projectKey("prj_oss"), heading: "tategaki-js", blocks: [block("b4", "Wrote a layout library with 1,400 stars.")] },
  ],
};

const assembled = (content: RenderContent = CONTENT, record: ResumeRecord = RECORD) =>
  assembleResume({ content, record, identity: IDENTITY, today: TODAY });

describe("the English résumé document", () => {
  it("has no title, and runs Summary → Skills → Experience → Projects → Education → Certifications → Languages", () => {
    const doc = assembled();
    expect(doc.name).toBe("Mika Tanabe");
    expect(doc.contact).toEqual(["mika@example.com"]);
    expect(doc.sections.map((s) => s.heading)).toEqual([
      "Summary",
      "Skills",
      "Experience",
      "Projects",
      "Education",
      "Certifications",
      "Languages",
    ]);
    expect(resumeMarkdown(doc)).not.toContain("Résumé (English)");
  });

  it("refuses Japanese script in record names and generated prose", () => {
    expect(() => assembled(CONTENT, { ...RECORD, employers: [employer({ name: "架空株式会社" })] })).toThrow(/employer 架空株式会社 name/);
    expect(() => assembled({ sections: [{ key: "summary", heading: "Summary", blocks: [block("j1", "日本語", "paragraph")] }] })).toThrow(/summary/);
  });

  it("refuses an old version whose experience heading names no employer the record includes", () => {
    const unmatched: RenderContent = {
      sections: [{ key: "experience", heading: "Experience", blocks: [
        block("h1", "Unknown company · Jan 2020 – Present", "paragraph"),
        block("b1", "Built a service."),
      ] }],
    };
    expect(() => assembled(unmatched)).toThrow(ResumeAssemblyError);
    const headless: RenderContent = {
      sections: [{ key: "experience", heading: "Experience", blocks: [block("b1", "Built a service.")] }],
    };
    expect(() => assembled(headless)).toThrow(/names no employer/);
  });

  it("refuses an employer, project, school or profile name with no Latin script", () => {
    const tertiary = RECORD.educations[1]!;
    const records: ResumeRecord[] = [
      { ...RECORD, employers: [employer({ name: "Компания" })] },
      { ...RECORD, employers: [employer({ name: "Harbourline Компания" })] },
      { ...RECORD, projects: [{ ...RECORD.projects[0]!, name: "Проект" }] },
      { ...RECORD, educations: [{ ...tertiary, institution: "Πανεπιστήμιο" }] },
    ];
    for (const record of records) expect(() => assembled(CONTENT, record)).toThrow(/Latin-script name/);
    expect(() => assembleResume({ content: CONTENT, record: RECORD, identity: { ...IDENTITY, nameLatin: "Мика Танабе" }, today: TODAY }))
      .toThrow(/Latin-script name for profile name/);
    expect(() => assembled(CONTENT, { ...RECORD, employers: [employer({ name: "Société Générale Zürich" })] })).not.toThrow();
  });

  it("heads each job from the record: company, city, Mon YYYY dates, and every title held there", () => {
    const experience = assembled().sections.find((s) => s.key === "experience")!.blocks;
    expect(experience).toEqual([
      { kind: "entry", lead: "Harbourline Systems Inc.", detail: "Osaka", dates: "Jan 2024 – Present" },
      { kind: "subtitle", text: "Staff Engineer" },
      { kind: "bullet", text: "Cut deploys to 5 minutes.", factIds: [] },
      { kind: "entry", lead: "Pinecrest Retail K.K.", detail: "Tokyo", dates: "Jul 2019 – Dec 2023" },
      { kind: "subtitle", text: "Tech Lead (Apr 2021 – Dec 2023) · Senior Engineer (Jul 2019 – Mar 2021)" },
      { kind: "bullet", text: "Raised conversion 9%.", factIds: [] },
    ]);
  });

  it("prints an employer the version wrote nothing for, so the history has no gap", () => {
    const content = { sections: CONTENT.sections.filter((s) => s.key !== employerChapterKey("emp_before")) };
    const experience = assembled(content).sections.find((s) => s.key === "experience")!.blocks;
    expect(experience.filter((b) => b.kind === "entry").map((b) => (b as { lead: string }).lead)).toEqual([
      "Harbourline Systems Inc.",
      "Pinecrest Retail K.K.",
    ]);
  });

  it("joins an old version's heading-led experience section to the record by name", () => {
    const legacy: RenderContent = {
      sections: [
        {
          key: "experience",
          heading: "Experience",
          blocks: [
            block("p1", "Pinecrest Retail K.K. · Tech Lead (2021-04 – 2023-12) · 2019-07 – 2023-12", "paragraph"),
            block("p2", "Raised conversion 9%."),
          ],
        },
      ],
    };
    const experience = assembled(legacy).sections.find((s) => s.key === "experience")!.blocks;
    const pinecrest = experience.findIndex((b) => b.kind === "entry" && b.lead === "Pinecrest Retail K.K.");
    expect(experience[pinecrest + 2]).toEqual({ kind: "bullet", text: "Raised conversion 9%.", factIds: [] });
    expect(resumeMarkdown(assembled(legacy))).not.toContain("2019-07");
  });

  it("lists independent projects only, with their bullets", () => {
    const projects = assembled().sections.find((s) => s.key === "projects")!.blocks;
    expect(projects).toEqual([
      { kind: "entry", lead: "tategaki-js", detail: null, dates: "May 2020 – Present" },
      { kind: "bullet", text: "Wrote a layout library with 1,400 stars.", factIds: [] },
    ]);
  });

  it("keeps the facts each written line cites onto the page, and none on a line from the record (issue #110)", () => {
    const cited: RenderContent = {
      sections: CONTENT.sections.map((s) => ({
        ...s,
        blocks: s.blocks.map((b) => ({ ...b, factIds: [`fct_${b.id}`] })),
      })),
    };
    const sent = resumeSentPage(assembled(cited));
    expect(sent.sections.flatMap((s) => s.blocks).every((b) => !("factIds" in b))).toBe(true);
    const page = resumeSentPage(assembled(cited), true);
    const factIdsOf = (text: string) =>
      page.sections.flatMap((s) => s.blocks).find((b) => b.text === text)!.factIds;

    expect(factIdsOf("Platform engineer who ships.")).toEqual(["fct_b1"]);
    expect(factIdsOf("Cut deploys to 5 minutes.")).toEqual(["fct_b2"]);
    expect(factIdsOf("Wrote a layout library with 1,400 stars.")).toEqual(["fct_b4"]);
    expect(factIdsOf("Staff Engineer") ?? []).toEqual([]);
  });

  it("leaves out schooling below university, the 学部・学科, expired and other certifications, and puts a language score on its own line", () => {
    const doc = assembled();
    expect(doc.sections.find((s) => s.key === "education")!.blocks).toEqual([
      { kind: "entry", lead: "Seaside Institute of Technology", detail: "Bachelor of Engineering, Computer Science", dates: "2015" },
    ]);
    expect(doc.sections.find((s) => s.key === "certifications")!.blocks).toEqual([
      { kind: "paragraph", text: "Certified Kubernetes Administrator, 2025 · Information Security Exam, 2016" },
    ]);
    expect(doc.sections.find((s) => s.key === "languages")!.blocks).toEqual([
      { kind: "paragraph", text: "TOEIC Listening & Reading 900 (2018)" },
    ]);
    expect(resumeMarkdown(doc)).not.toMatch(/Cloud Associate|driving licence|Kitanomori/);
  });

  it("keeps a vocational programme and a row whose level is not recorded", () => {
    const doc = assembled(CONTENT, {
      ...RECORD,
      educations: [
        ...RECORD.educations,
        { ...RECORD.educations[0]!, id: "edu_voc", institution: "Harbour Design Academy", faculty: null, degree: "Diploma", fieldOfStudy: "Web Design", startedOn: "2015-04-01", endedOn: "2016-03-01", level: "vocational" },
        { ...RECORD.educations[0]!, id: "edu_unknown", institution: "Northgate Evening School", faculty: null, level: null },
      ],
    });
    expect(doc.sections.find((s) => s.key === "education")!.blocks.map((b) => b.kind === "entry" && b.lead)).toEqual([
      "Seaside Institute of Technology",
      "Harbour Design Academy",
      "Northgate Evening School",
    ]);
  });

  it("says an unfinished course is unfinished, and when one in progress is expected", () => {
    const doc = assembled(CONTENT, {
      ...RECORD,
      educations: [
        { ...RECORD.educations[1]!, id: "edu_left", outcome: "withdrawn", startedOn: "2011-04-01", endedOn: "2013-03-01" },
        { ...RECORD.educations[1]!, id: "edu_now", outcome: "expected", startedOn: "2025-04-01", endedOn: "2027-03-01" },
      ],
    });
    expect(doc.sections.find((s) => s.key === "education")!.blocks).toEqual([
      { kind: "entry", lead: "Seaside Institute of Technology", detail: "Bachelor of Engineering, Computer Science, not completed", dates: "2011 – 2013" },
      { kind: "entry", lead: "Seaside Institute of Technology", detail: "Bachelor of Engineering, Computer Science", dates: "Expected Mar 2027" },
    ]);
  });

  it("refuses a Japanese-script field that would reach the English résumé", () => {
    expect(() => assembled(CONTENT, {
      ...RECORD,
      employers: [employer({ city: "大阪", roles: [{ title: "主任", startedOn: "2024-01-01", endedOn: null }] })],
      skills: [{ name: "言語", skills: ["Go", "日本語組版"] }],
    })).toThrow(ResumeLanguageError);
  });

  it("writes the skills groups with their names, and an ungrouped list without one", () => {
    const grouped = assembled().sections.find((s) => s.key === "skills")!.blocks;
    expect(grouped[0]).toEqual({ kind: "labelled", label: "Languages", text: "Go, TypeScript" });
    const plain = assembled(CONTENT, { ...RECORD, skills: [{ name: "", skills: ["Go", "Kafka"] }] });
    expect(plain.sections.find((s) => s.key === "skills")!.blocks).toEqual([{ kind: "paragraph", text: "Go, Kafka" }]);
    expect(assembled(CONTENT, { ...RECORD, skills: [] }).sections.some((s) => s.key === "skills")).toBe(false);
  });

  it("gives a sent copy's screen the same text in the same order", () => {
    const page = resumeSentPage(assembled());
    expect(page.stamp).toBeNull();
    expect(page.sections[2]!.blocks[0]).toEqual({ kind: "row", text: "Harbourline Systems Inc. · Osaka · Jan 2024 – Present" });
  });
});

describe("the header", () => {
  const FILLED = {
    headline: "Platform Engineer",
    city: "Sapporo",
    country: "Japan",
    phone: "+81 90-0000-4321",
    linkedinUrl: "https://www.linkedin.com/in/mika-example/",
    githubUrl: "github.com/mika-example",
    portfolioUrl: "http://mika.example.invalid/work/",
  };
  const EMPTY = { headline: null, city: null, country: null, phone: null, linkedinUrl: null, githubUrl: null, portfolioUrl: null };

  const withHeader = (resume: typeof EMPTY | typeof FILLED | Record<keyof typeof EMPTY, string | null>) =>
    assembleResume({ content: CONTENT, record: RECORD, identity: { ...IDENTITY, resume }, today: TODAY });

  /** The paragraphs before the first section heading, as Word holds them: text, size and colour. */
  const fileHeader = async (doc: ReturnType<typeof withHeader>) => {
    const xml = new PizZip(await resumeDocx(doc, "a4", { title: "t", author: "a" })).file("word/document.xml")!.asText();
    const paragraphs = xml.split("</w:p>").map((p) => ({
      text: [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(""),
      size: /<w:sz w:val="(\d+)"/.exec(p)?.[1] ?? null,
      color: /<w:color w:val="([0-9A-F]+)"/.exec(p)?.[1] ?? null,
    }));
    return paragraphs.slice(0, paragraphs.findIndex((p) => p.text === "Summary"));
  };
  const markdownHeader = (doc: ReturnType<typeof withHeader>) =>
    resumeMarkdown(doc).split("\n## ")[0]!.split("\n").filter((line) => line !== "");

  it("prints every filled field: the name, an 11pt accent headline, then one contact line", async () => {
    const doc = withHeader(FILLED);
    const contact = "Sapporo, Japan · mika@example.com · +81 90-0000-4321 · www.linkedin.com/in/mika-example/ · github.com/mika-example · mika.example.invalid/work/";
    expect(doc.headline).toBe("Platform Engineer");
    expect(doc.contact).toEqual([contact]);

    const [name, headline, line, ...rest] = await fileHeader(doc);
    expect(rest).toEqual([]);
    expect(name).toMatchObject({ text: "Mika Tanabe", size: "40" });
    expect(headline).toMatchObject({ text: "Platform Engineer", size: "22" });
    expect(headline!.color).not.toBeNull();
    expect(line).toMatchObject({ text: contact, size: "19" });
    expect(line!.color).not.toBe(headline!.color);

    expect(markdownHeader(doc)).toEqual(["# Mika Tanabe", "Platform Engineer", contact]);
    const page = resumeSentPage(doc);
    expect(page).toMatchObject({ title: null, name: "Mika Tanabe", headline: "Platform Engineer", contact: [contact] });
  });

  it("prints only the name and email when no résumé field is filled", async () => {
    const doc = withHeader(EMPTY);
    expect(doc.headline).toBeNull();
    expect((await fileHeader(doc)).map((p) => p.text)).toEqual(["Mika Tanabe", "mika@example.com"]);
    expect(markdownHeader(doc)).toEqual(["# Mika Tanabe", "mika@example.com"]);
    const page = resumeSentPage(doc);
    expect(page.headline).toBeUndefined();
    expect(page.contact).toEqual(["mika@example.com"]);
  });

  it("leaves the phone out when it is not opted in, and closes the line up around it", async () => {
    const doc = withHeader({ ...FILLED, phone: null, portfolioUrl: null });
    const contact = "Sapporo, Japan · mika@example.com · www.linkedin.com/in/mika-example/ · github.com/mika-example";
    expect((await fileHeader(doc)).map((p) => p.text)).toEqual(["Mika Tanabe", "Platform Engineer", contact]);
    expect(markdownHeader(doc)).toEqual(["# Mika Tanabe", "Platform Engineer", contact]);
    expect(resumeSentPage(doc).contact).toEqual([contact]);
    expect(withHeader({ ...FILLED, phone: "   " }).contact[0]).not.toMatch(/·\s*·/);
  });

  it("refuses Japanese script in a header field", () => {
    expect(() => withHeader({ ...EMPTY, headline: "バックエンドエンジニア" })).toThrow(ResumeLanguageError);
    expect(() => withHeader({ ...EMPTY, city: "札幌" })).toThrow(ResumeLanguageError);
  });
});

describe("the bullet budget", () => {
  it("is 4–5 for the two most recent employers, 1–2 past eight years, and 2–3 between", () => {
    expect(bulletBudget(0, null, TODAY)).toEqual({ min: 4, max: 5 });
    expect(bulletBudget(1, "2023-12-01", TODAY)).toEqual({ min: 4, max: 5 });
    expect(bulletBudget(2, "2020-06-01", TODAY)).toEqual({ min: 2, max: 3 });
    expect(bulletBudget(3, "2017-03-01", TODAY)).toEqual({ min: 1, max: 2 });
    // Age wins over position: a second employer that ended before a long gap.
    expect(bulletBudget(1, "2016-01-01", TODAY)).toEqual({ min: 1, max: 2 });
  });

  it("reaches the prompt on each employer's line, and on no other render", () => {
    const spec = {
      kind: "english_resume",
      language: "en",
      subjectName: "Mika Tanabe",
      register: "REGISTER",
      employers: [employer({ bullets: { min: 4, max: 5 } })],
      projects: [],
      workOutsideEmployment: false,
      desiredRoleNote: null,
      careerGaps: [],
      educations: [],
      certifications: [],
      curatedSkills: null,
      jobDescription: null,
    } satisfies RenderSpec;
    expect(buildGenerationPrompt(spec)).toMatch(/id emp_now · .* · bullet budget 4–5/);
    expect(buildGenerationPrompt({ ...spec, employers: [employer()] })).not.toContain("bullet budget");
  });
});

describe("what the model returned", () => {
  const spec = {
    kind: "english_resume",
    language: "en",
    subjectName: "Mika Tanabe",
    register: "REGISTER",
    employers: RECORD.employers,
    projects: RECORD.projects,
    workOutsideEmployment: true,
    desiredRoleNote: null,
    careerGaps: [],
    educations: [],
    certifications: [],
    curatedSkills: null,
    jobDescription: null,
  } satisfies RenderSpec;

  it("uses the record's headings for valid model sections", () => {
    const shaped = shapeResumeContent(
      {
        sections: [
          { key: employerChapterKey("emp_before"), heading: "Invented header", blocks: [block("x2", "Raised conversion 9%.")] },
          { key: "summary", heading: "Profile", blocks: [block("x3", "Platform engineer.", "paragraph")] },
          { key: projectKey("prj_oss"), heading: "Project", blocks: [block("x4", "Built a library.")] },
        ],
      },
      spec,
    );
    expect(shaped.sections.map((s) => [s.key, s.heading, s.blocks.map((b) => `${b.kind}:${b.text}`)])).toEqual([
      ["summary", "Summary", ["paragraph:Platform engineer."]],
      [employerChapterKey("emp_before"), "Pinecrest Retail K.K.", ["bullet:Raised conversion 9%."]],
      [projectKey("prj_oss"), "tategaki-js", ["bullet:Built a library."]],
    ]);
  });

  it("refuses unexpected, duplicate, wrongly typed, and over-bound model sections", () => {
    const valid = [
      { key: "summary", heading: "Summary", blocks: [{ kind: "paragraph", text: "Platform engineer.", factIds: [] }] },
      { key: projectKey("prj_oss"), heading: "Project", blocks: [{ kind: "bullet", text: "Built a library.", factIds: [] }] },
    ];
    const invalid = [
      [...valid, { key: "education", heading: "Education", blocks: [{ kind: "row", text: "School", factIds: [] }] }],
      [...valid, valid[0]!],
      [{ ...valid[0]!, blocks: [{ kind: "bullet", text: "Wrong kind.", factIds: [] }] }, valid[1]!],
      [valid[0]!],
    ];
    for (const sections of invalid) {
      expect(() => parseGeneratedRender({ sections }, spec)).toThrow();
    }
  });

  it("keeps an over-long line for the rewrite rather than refusing the document", () => {
    const long = "x".repeat(241);
    const parsed = parseGeneratedRender({ sections: [
      { key: "summary", heading: "Summary", blocks: [{ kind: "paragraph", text: Array(50).fill("word").join(" "), factIds: [] }] },
      { key: projectKey("prj_oss"), heading: "Project", blocks: [{ kind: "bullet", text: long, factIds: [] }] },
    ] }, spec);
    expect(resumeOverLimit(parsed).map((over) => over.kind)).toEqual(["summary", "bullet"]);
  });

  it("keeps the first bullets of an employer over its budget", () => {
    const budgeted = { ...spec, employers: spec.employers.map((e) => ({ ...e, bullets: { min: 1, max: 2 } })) };
    const shaped = parseGeneratedRender({ sections: [
      { key: "summary", heading: "Summary", blocks: [{ kind: "paragraph", text: "Platform engineer.", factIds: [] }] },
      { key: employerChapterKey("emp_now"), heading: "Employer", blocks: ["One.", "Two.", "Three."].map((text) => ({ kind: "bullet", text, factIds: [] })) },
      { key: projectKey("prj_oss"), heading: "Project", blocks: [{ kind: "bullet", text: "Built a library.", factIds: [] }] },
    ] }, budgeted);
    expect(shaped.sections.find((s) => s.key === employerChapterKey("emp_now"))!.blocks.map((b) => b.text)).toEqual(["One.", "Two."]);
  });

  it("requires a nonempty Summary paragraph", () => {
    expect(() => parseGeneratedRender({ sections: [
      { key: employerChapterKey("emp_before"), heading: "Employer", blocks: [{ kind: "bullet", text: "Improved delivery.", factIds: [] }] },
      { key: projectKey("prj_oss"), heading: "Project", blocks: [{ kind: "bullet", text: "Built a library.", factIds: [] }] },
    ] }, spec)).toThrow(/Summary/);
  });

  it("rejects edited section conversions while preserving legacy experience edits", () => {
    const current = { sections: [
      { key: "summary", heading: "Summary", blocks: [block("s1", "Platform engineer.", "paragraph")] },
      { key: employerChapterKey("emp_before"), heading: "Employer", blocks: [block("e1", "Improved delivery.")] },
    ] } satisfies RenderContent;
    const invalid = [
      { ...current, sections: [current.sections[0]!, { ...current.sections[1]!, blocks: [block("e1", "Improved delivery.", "paragraph")] }] },
      { ...current, sections: [{ ...current.sections[0]!, blocks: [block("s1", "Platform engineer.")] }, current.sections[1]!] },
      { ...current, sections: [...current.sections, current.sections[1]!] },
      { ...current, sections: [...current.sections, { key: "education", heading: "Education", blocks: [block("x1", "School")] }] },
    ];
    for (const content of invalid) expect(() => validateResumeEditShape(content, current)).toThrow();
    const legacy = { sections: [{ key: "experience", heading: "Experience", blocks: [block("h1", "Old heading", "paragraph"), block("b1", "Old bullet")] }] } satisfies RenderContent;
    expect(() => validateResumeEditShape({ sections: [{ ...legacy.sections[0]!, blocks: [block("h1", "Revised heading", "paragraph"), block("b1", "Revised bullet")] }] }, legacy)).not.toThrow();
  });

  it("edits older résumé sections even without an experience section", () => {
    const legacy: RenderContent = { sections: [
      { key: "summary", heading: "Summary", blocks: [block("s1", "Engineer.", "paragraph")] },
      { key: "skills", heading: "Skills", blocks: [block("s2", "TypeScript", "paragraph")] },
      { key: "education", heading: "Education", blocks: [{ id: "s3", kind: "row", text: "Example University", factIds: [] }] },
    ] };
    const edited: RenderContent = { sections: legacy.sections.map((section) =>
      section.key === "summary"
        ? { ...section, blocks: [block("s1", "Experienced engineer.", "paragraph")] }
        : section,
    ) };
    expect(() => validateResumeEditShape(edited, legacy)).not.toThrow();
    const withExperience: RenderContent = { sections: [...legacy.sections,
      { key: "experience", heading: "Experience", blocks: [block("s4", "Old role", "paragraph")] },
    ] };
    expect(() => validateResumeEditShape({ sections: [...edited.sections, withExperience.sections[3]!] }, withExperience)).not.toThrow();
    expect(() => validateResumeEditShape({ sections: edited.sections.slice(0, 2) }, legacy)).toThrow();
    expect(() => validateResumeEditShape({ sections: [edited.sections[0]!, edited.sections[1]!, edited.sections[1]!] }, legacy)).toThrow();
    expect(() => validateResumeEditShape({ sections: [edited.sections[0]!, edited.sections[1]!,
      { ...edited.sections[2]!, key: "certifications" }] }, legacy)).toThrow();
    expect(() => validateResumeEditShape({ sections: [edited.sections[0]!, edited.sections[1]!,
      { ...edited.sections[2]!, blocks: [block("s3", "Example University", "paragraph")] }] }, legacy)).toThrow();
  });

  it("recognises an older version that holds only keys this layout still uses", () => {
    const projectsAsParagraphs: RenderContent = { sections: [
      { key: "summary", heading: "Summary", blocks: [block("s1", "Engineer.", "paragraph")] },
      { key: "projects", heading: "Projects", blocks: [block("p1", "tategaki-js: a vertical text library.", "paragraph")] },
    ] };
    const reworded = (content: RenderContent, id: string, text: string): RenderContent => ({
      sections: content.sections.map((section) => ({
        ...section,
        blocks: section.blocks.map((b) => (b.id === id ? { ...b, text } : b)),
      })),
    });
    expect(() => validateResumeEditShape(reworded(projectsAsParagraphs, "s1", "Platform engineer."), projectsAsParagraphs)).not.toThrow();
    const noSummary: RenderContent = { sections: [
      { key: "projects", heading: "Projects", blocks: [block("p1", "Wrote a layout library.")] },
    ] };
    expect(() => validateResumeEditShape(reworded(noSummary, "p1", "Wrote a vertical layout library."), noSummary)).not.toThrow();
    expect(() => validateResumeEditShape({ sections: [
      { ...projectsAsParagraphs.sections[0]!, blocks: [block("s1", "Engineer.")] },
      projectsAsParagraphs.sections[1]!,
    ] }, projectsAsParagraphs)).toThrow();
  });
});

describe("a job header the record cannot complete", () => {
  it("names each job with no city, no role, or only untitled roles, and passes complete ones", () => {
    const incomplete = incompleteJobHeaders([
      employer(),
      employer({ id: "emp_nocity", name: "Gull Freight Ltd.", city: null }),
      employer({ id: "emp_blank", name: "Tern Labs", city: "  ", roles: [] }),
      employer({ id: "emp_untitled", name: "Wren Data", roles: [{ title: " ", startedOn: "2024-01-01", endedOn: null }] }),
    ]);
    expect(incomplete).toEqual([
      { employerId: "emp_nocity", name: "Gull Freight Ltd.", missing: ["city"] },
      { employerId: "emp_blank", name: "Tern Labs", missing: ["city", "role"] },
      { employerId: "emp_untitled", name: "Wren Data", missing: ["role"] },
    ]);
    expect(incompleteJobHeadersMessage(incomplete)).toBe(
      "Every job on the English résumé is headed by its city and title. Gull Freight Ltd. needs a city; Tern Labs needs a city and a role with a title; Wren Data needs a role with a title.",
    );
  });

  it("refuses to assemble any version over a job header with a gap, naming the gaps", () => {
    const record = { ...RECORD, employers: [employer({ city: null })] };
    let refused: unknown;
    try {
      assembled(CONTENT, record);
    } catch (error) {
      refused = error;
    }
    expect(refused).toBeInstanceOf(ResumeJobHeaderError);
    expect((refused as ResumeJobHeaderError).jobHeaders).toEqual([
      { employerId: "emp_now", name: "Harbourline Systems Inc.", missing: ["city"] },
    ]);
    expect((refused as Error).message).toBe(
      "Every job on the English résumé is headed by its city and title. Harbourline Systems Inc. needs a city.",
    );
  });

  it("finds nothing to refuse in a record whose jobs all have both", () => {
    expect(incompleteJobHeaders(RECORD.employers)).toEqual([]);
  });
});

describe("the file", () => {
  const xmlOf = async (paper: "a4" | "letter" = "a4") => {
    const bytes = await resumeDocx(assembled(), paper, { title: "Mika Tanabe – Résumé", author: "Mika Tanabe" });
    const zip = new PizZip(bytes);
    return { zip, document: zip.file("word/document.xml")!.asText() };
  };

  it("has nothing in a header or footer, real list paragraphs, one sans-serif family and no table", async () => {
    const { zip, document } = await xmlOf();
    expect(Object.keys(zip.files).filter((name) => /header|footer/.test(name))).toEqual([]);
    expect(document).not.toContain("<w:tbl>");
    expect(document).toContain("<w:numPr>");
    const styles = zip.file("word/styles.xml")!.asText();
    const fonts = new Set([...styles.matchAll(/w:ascii="([^"]+)"/g)].map((m) => m[1]));
    expect(fonts).toEqual(new Set(["Calibri"]));
    expect(document).not.toContain("Résumé (English)");
  });

  it("is laid out on the profile's paper, with margins inside 15–16 mm", async () => {
    expect((await xmlOf("a4")).document).toMatch(/<w:pgSz w:w="11906" w:h="16838"/);
    expect((await xmlOf("letter")).document).toMatch(/<w:pgSz w:w="12240" w:h="15840"/);
    const margin = Number(/<w:pgMar w:top="(\d+)"/.exec((await xmlOf()).document)![1]);
    expect(margin / 56.7).toBeGreaterThanOrEqual(15);
    expect(margin / 56.7).toBeLessThanOrEqual(16);
  });

  it("names its author in its properties", async () => {
    const { zip } = await xmlOf();
    expect(zip.file("docProps/core.xml")!.asText()).toContain("<dc:creator>Mika Tanabe</dc:creator>");
  });
});

describe("the file name", () => {
  it("is <First>-<Last>-Resume-<YYYY-MM>, in the month the version was accepted in Tokyo", () => {
    expect(resumeFilename("Mika Tanabe", "docx", new Date("2026-10-31T16:00:00Z"))).toBe("Mika-Tanabe-Resume-2026-11-01.docx");
    expect(resumeFilename("Zoë  O'Brien-Smith", "md", new Date("2026-10-10T00:00:00Z"))).toBe("Zoe-OBrien-Smith-Resume-2026-10-10.md");
    expect(resumeFilename("田辺", "docx", new Date("2026-10-10T00:00:00Z"))).toBe("Resume-2026-10-10.docx");
  });

  it("writes months as words, never numerically", () => {
    expect(monthSpan("2021-04-01", "2023-12-01")).toBe("Apr 2021 – Dec 2023");
  });
});

describe("the degree and field on an education line", () => {
  it("prints a field the degree does not already name", () => {
    expect(studiedText("Bachelor of Engineering", "Computer Science")).toBe("Bachelor of Engineering, Computer Science");
  });

  it("does not print the field twice when the degree names it, in any case", () => {
    expect(studiedText("Bachelor of Science in Computer Science", "Computer Science")).toBe("Bachelor of Science in Computer Science");
    expect(studiedText("Bachelor of Science in computer science", "Computer Science")).toBe("Bachelor of Science in computer science");
  });

  it("matches the field only as whole words", () => {
    expect(studiedText("Bachelor of Arts in Political Science", "IT")).toBe("Bachelor of Arts in Political Science, IT");
    expect(studiedText("Bachelor of Fine Arts", "Art")).toBe("Bachelor of Fine Arts, Art");
    expect(studiedText("Bachelor of Laws in Lawn Management", "Law")).toBe("Bachelor of Laws in Lawn Management, Law");
    expect(studiedText("Bachelor of Arts in Art", "art")).toBe("Bachelor of Arts in Art");
  });

  it("reaches the document", () => {
    const educations = RECORD.educations.map((e) =>
      e.id === "edu_uni" ? { ...e, degree: "Bachelor of Science in Computer Science" } : e,
    );
    const education = assembled(CONTENT, { ...RECORD, educations }).sections.find((s) => s.key === "education")!;
    expect(education.blocks).toContainEqual(
      { kind: "entry", lead: "Seaside Institute of Technology", detail: "Bachelor of Science in Computer Science", dates: "2015" },
    );
  });
});

describe("the skills line with nothing curated", () => {
  /** Invented technologies, each named by `n` facts. */
  const evidence = (counts: Record<string, number>, prefix = "f") =>
    Object.entries(counts).flatMap(([name, n]) =>
      Array.from({ length: n }, (_, i) => ({ id: `${prefix}_${name}_${i}`, technologies: [name] })),
    );

  it("lists each skill once, however spelled, counting the spellings together", () => {
    const ranked = rankedSkills([
      ...evidence({ zod: 2, Zod: 2, Plinth: 3 }),
      ...evidence({ S3: 1, "AWS S3": 1, "Amazon S3": 2 }, "g"),
    ]);
    // Four facts each: a tie, settled by name.
    expect(resumeSkills([], ranked)).toEqual([{ name: "", skills: ["Amazon S3", "Zod", "Plinth"] }]);
  });

  it("never renames a bare word into a product the record did not name", () => {
    const ranked = rankedSkills(evidence({ Lambda: 2, node: 1, vue: 1, ts: 1, js: 1 }));
    expect(resumeSkills([], ranked)).toEqual([{ name: "", skills: ["Lambda", "js", "node", "ts", "vue"] }]);
  });

  it("stops at twenty, keeping the best-evidenced", () => {
    const counts = Object.fromEntries(Array.from({ length: 800 }, (_, i) => [`Tool${String(i).padStart(3, "0")}`, i < 30 ? 30 - i : 1]));
    const [line] = resumeSkills([], rankedSkills(evidence(counts)));
    expect(line!.skills).toHaveLength(20);
    expect(line!.skills.slice(0, 3)).toEqual(["Tool000", "Tool001", "Tool002"]);
  });

  it("prints in the file the line the Skills screen previews, whatever the version cites", () => {
    const rows = [
      ...evidence({ Plinth: 5 }),
      { id: "cited_1", technologies: ["Vorbit"] },
    ];
    const skills = resumeSkills([], rankedSkills(rows));
    const record: ResumeRecord = { ...RECORD, skills };
    const content: RenderContent = {
      sections: CONTENT.sections.map((s) =>
        s.key === employerChapterKey("emp_now") ? { ...s, blocks: [{ ...s.blocks[0]!, factIds: ["cited_1"] }] } : s,
      ),
    };
    const file = assembled(content, record).sections.find((s) => s.key === "skills")!;
    expect(file.blocks).toEqual([{ kind: "paragraph", text: "Plinth, Vorbit" }]);
    const page = resumeSentPage(assembled(content, record)).sections;
    expect(page.filter((s) => s.heading === "Skills")).toEqual(skillsSectionPage(skills));
  });

  it("prints a curation as curated: each skill once, and never cut", () => {
    const many = Array.from({ length: 30 }, (_, i) => `Tool${i}`);
    const curated = resumeSkills(
      [{ name: "Tools", nameJa: null, skills: [...many, "tool0"] }, { name: "More", nameJa: null, skills: ["TOOL1"] }],
      [...many, "tool0", "TOOL1"],
    );
    expect(curated).toEqual([{ name: "Tools", nameJa: null, skills: many }]);
  });
});

describe("an over-long line from the model", () => {
  const spec = {
    kind: "english_resume",
    language: "en",
    subjectName: "Mika Tanabe",
    register: "REGISTER",
    employers: RECORD.employers.map((e) => ({ ...e, bullets: { min: 1, max: 5 } })),
    projects: RECORD.projects,
    workOutsideEmployment: true,
    desiredRoleNote: null,
    careerGaps: [],
    educations: [],
    certifications: [],
    curatedSkills: null,
    jobDescription: null,
  } satisfies RenderSpec;
  const facts = [
    { id: "f1", claim: "Cut deploys from 40 minutes to 5.", provenance: "measured", disclosure: "public", technologies: [] },
    { id: "f2", claim: "Rebuilt the pipeline for a bank.", provenance: "attested", disclosure: "restricted", technologies: [] },
  ] satisfies RenderFact[];
  const long = `Rebuilt the deploy pipeline ${"and more ".repeat(30)}cutting deploys from 40 minutes to 5.`;
  const content = (): RenderContent => ({
    sections: [
      { key: "summary", heading: "Summary", blocks: [block("b1", "Platform engineer.", "paragraph")] },
      { key: employerChapterKey("emp_now"), heading: "Harbourline Systems Inc.", blocks: [
        { id: "b2", kind: "bullet", text: long, factIds: ["f1", "f2", "f_unknown"] },
        block("b3", "Raised conversion 9%."),
      ] },
      { key: projectKey("prj_oss"), heading: "tategaki-js", blocks: [block("b4", "Wrote a layout library.")] },
    ],
  });

  it("is rewritten alone, from the facts it cites, and the rest is kept", async () => {
    const asked: LineToShorten[][] = [];
    const repaired = await repairResumeBounds(content(), spec, facts, async (lines) => {
      asked.push(lines);
      return new Map([["b2", "Rebuilt the deploy pipeline, cutting deploys from 40 minutes to 5."]]);
    });
    expect(asked).toEqual([[{
      id: "b2",
      kind: "bullet",
      text: long,
      limit: "at most 240 characters",
      facts: [
        { id: "f1", claim: "Cut deploys from 40 minutes to 5.", restricted: false },
        { id: "f2", claim: "Rebuilt the pipeline for a bank.", restricted: true },
      ],
    }]]);
    expect(repaired.sections[1]!.blocks.map((b) => [b.id, b.text, b.factIds])).toEqual([
      ["b2", "Rebuilt the deploy pipeline, cutting deploys from 40 minutes to 5.", ["f1", "f2", "f_unknown"]],
      ["b3", "Raised conversion 9%.", []],
    ]);
  });

  it("asks nothing when every line is within its bound", async () => {
    const fine = { sections: content().sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => b.id !== "b2") })) };
    let called = false;
    const out = await repairResumeBounds(fine, spec, facts, async () => {
      called = true;
      return new Map();
    });
    expect(called).toBe(false);
    expect(out).toEqual(fine);
  });

  it("rewrites a summary of fifty words as one paragraph citing all its facts", async () => {
    const words = Array(30).fill("word").join(" ");
    const over: RenderContent = {
      sections: [
        { key: "summary", heading: "Summary", blocks: [
          { id: "s1", kind: "paragraph", text: words, factIds: ["f1"] },
          { id: "s2", kind: "paragraph", text: words, factIds: ["f2"] },
        ] },
        ...content().sections.slice(1).map((s) => ({ ...s, blocks: s.blocks.filter((b) => b.id !== "b2") })),
      ],
    };
    const repaired = await repairResumeBounds(over, spec, facts, async (lines) => {
      expect(lines).toMatchObject([{ id: "s1", kind: "summary", limit: "under 50 words", text: `${words} ${words}` }]);
      return new Map([["s1", "Platform engineer who cut deploys to 5 minutes."]]);
    });
    expect(repaired.sections[0]!.blocks).toEqual([
      { id: "s1", kind: "paragraph", text: "Platform engineer who cut deploys to 5 minutes.", factIds: ["f1", "f2"] },
    ]);
  });

  it("refuses the document only when a line is still over after the rewrite", async () => {
    await expect(repairResumeBounds(content(), spec, facts, async () => new Map([["b2", "y".repeat(241)]])))
      .rejects.toThrow(/over 240 characters/);
    await expect(repairResumeBounds(content(), spec, facts, async () => new Map()))
      .rejects.toBeInstanceOf(ModelUnavailableError);
  });

  it("reads back only the lines it asked for", () => {
    const asked = [{ id: "b2", kind: "bullet", text: long, limit: "", facts: [] }] satisfies LineToShorten[];
    expect(readShortened({ lines: [{ id: "b2", text: " Short. " }, { id: "b9", text: "Other." }, { id: "b2x" }] }, asked))
      .toEqual(new Map([["b2", "Short."]]));
    expect(readShortened(null, asked)).toEqual(new Map());
  });
});

describe("an employer's context line and Technologies line (issue #177)", () => {
  const spec = {
    kind: "english_resume",
    language: "en",
    subjectName: "Mika Tanabe",
    register: "REGISTER",
    employers: RECORD.employers.map((e) => ({ ...e, bullets: { min: 1, max: 2 } })),
    projects: RECORD.projects,
    workOutsideEmployment: true,
    desiredRoleNote: null,
    careerGaps: [],
    educations: [],
    certifications: [],
    curatedSkills: null,
    jobDescription: null,
  } satisfies RenderSpec;
  const NOW = employerChapterKey("emp_now");
  const cite = (id: string, text: string, kind: "paragraph" | "bullet", factIds: string[]) => ({ id, kind, text, factIds });
  const facts = (rows: [string, string[]][]) => rows.map(([id, technologies]) => ({ id, technologies }));

  it("keeps one context paragraph first, outside the bullet budget, and drops a row the model wrote", () => {
    const shaped = parseGeneratedRender({ sections: [
      { key: "summary", heading: "Summary", blocks: [{ kind: "paragraph", text: "Platform engineer.", factIds: [] }] },
      { key: NOW, heading: "Employer", blocks: [
        { kind: "paragraph", text: "A freight marketplace matching carriers to shippers.", factIds: [] },
        ...["One.", "Two.", "Three."].map((text) => ({ kind: "bullet", text, factIds: [] })),
        { kind: "row", text: "Technologies: Go", factIds: [] },
      ] },
      { key: projectKey("prj_oss"), heading: "Project", blocks: [{ kind: "bullet", text: "Built a library.", factIds: [] }] },
    ] }, spec);
    expect(shaped.sections.find((s) => s.key === NOW)!.blocks.map((b) => `${b.kind}:${b.text}`)).toEqual([
      "paragraph:A freight marketplace matching carriers to shippers.",
      "bullet:One.",
      "bullet:Two.",
    ]);
  });

  it("refuses a paragraph after a bullet, a second paragraph, and a context line with no bullet under it", () => {
    const summary = { key: "summary", heading: "Summary", blocks: [{ kind: "paragraph", text: "Platform engineer.", factIds: [] }] };
    const project = { key: projectKey("prj_oss"), heading: "Project", blocks: [{ kind: "bullet", text: "Built a library.", factIds: [] }] };
    const p = (text: string) => ({ kind: "paragraph", text, factIds: [] });
    const b = (text: string) => ({ kind: "bullet", text, factIds: [] });
    expect(() => parseGeneratedRender({ sections: [summary, { key: NOW, heading: "E", blocks: [b("One."), p("Late context.")] }, project] }, spec)).toThrow();
    expect(() => parseGeneratedRender({ sections: [summary, { key: NOW, heading: "E", blocks: [p("First."), p("Second."), b("One.")] }, project] }, spec)).toThrow();
    const alone = parseGeneratedRender({ sections: [summary, { key: NOW, heading: "E", blocks: [p("Context only.")] }, project] }, spec);
    expect(alone.sections.some((s) => s.key === NOW)).toBe(false);
  });

  it("computes the Technologies row from the facts the section cites, most-cited first, formats and Japanese script left out", () => {
    const content: RenderContent = { sections: [
      { key: "summary", heading: "Summary", blocks: [cite("s", "Platform engineer.", "paragraph", ["f9"])] },
      { key: NOW, heading: "E", blocks: [
        cite("c", "A freight marketplace.", "paragraph", []),
        cite("b1", "Cut deploys.", "bullet", ["f1", "f2"]),
        cite("b2", "Raised throughput.", "bullet", ["f3"]),
      ] },
    ] };
    const settled = withResumeTechnologies(content, spec, facts([
      ["f1", ["Go", "JSON", "Kubernetes"]],
      ["f2", ["go", "社内基盤"]],
      ["f3", ["Kubernetes", "PostgreSQL", "HTTP 503"]],
      ["f9", ["Rust"]],
    ]));
    const row = settled.sections.find((s) => s.key === NOW)!.blocks.at(-1)!;
    expect(row.kind).toBe("row");
    expect(row.text).toBe("Technologies: Go, Kubernetes, PostgreSQL");
    expect(row.factIds.sort()).toEqual(["f1", "f2", "f3"]);
    // Settling twice gives one row, not two.
    const again = withResumeTechnologies(settled, spec, facts([["f1", ["Go"]]]));
    expect(again.sections.find((s) => s.key === NOW)!.blocks.filter((b) => b.kind === "row").map((b) => b.text)).toEqual(["Technologies: Go"]);
  });

  it("lists only curated skills, in the curated spelling, and no more than the cap", () => {
    const many = Array.from({ length: 12 }, (_, i) => `Tool${i}`);
    const content: RenderContent = { sections: [{ key: NOW, heading: "E", blocks: [cite("b1", "Built it.", "bullet", ["f1", "f2"])] }] };
    const curated = withResumeTechnologies(content, { curatedSkills: [{ name: "Web", nameJa: null, skills: ["Next.js", "Go"] }] }, facts([["f1", ["Next.js 15", "ClientCRM"]], ["f2", ["Go"]]]));
    expect(curated.sections[0]!.blocks.at(-1)!.text).toBe("Technologies: Next.js, Go");
    const capped = withResumeTechnologies(content, spec, facts([["f1", many]]));
    expect(capped.sections[0]!.blocks.at(-1)!.text.split(", ")).toHaveLength(RESUME_TECHNOLOGIES_CAP);
  });

  it("sets the context line under the titles, then the bullets, then Technologies, in every format", async () => {
    const content: RenderContent = { sections: [
      ...CONTENT.sections.filter((s) => s.key !== NOW),
      { key: NOW, heading: "Harbourline Systems Inc.", blocks: [
        cite("c", "A freight marketplace matching carriers to shippers.", "paragraph", []),
        cite("b", "Cut deploys to 5 minutes.", "bullet", ["f1"]),
        { id: "t", kind: "row", text: "Technologies: Go, Kubernetes", factIds: ["f1"] },
      ] },
    ] };
    const doc = assembled(content);
    const experience = doc.sections.find((s) => s.key === "experience")!.blocks;
    expect(experience.slice(0, 5)).toEqual([
      { kind: "entry", lead: "Harbourline Systems Inc.", detail: "Osaka", dates: "Jan 2024 – Present" },
      { kind: "subtitle", text: "Staff Engineer" },
      { kind: "paragraph", text: "A freight marketplace matching carriers to shippers.", factIds: [] },
      { kind: "bullet", text: "Cut deploys to 5 minutes.", factIds: ["f1"] },
      { kind: "labelled", label: "Technologies", text: "Go, Kubernetes" },
    ]);
    expect(resumeMarkdown(doc)).toContain("A freight marketplace matching carriers to shippers.\n\n- Cut deploys to 5 minutes.\n\n**Technologies:** Go, Kubernetes");
    const page = resumeSentPage(doc).sections.find((s) => s.heading === "Experience")!.blocks;
    expect(page.slice(2, 5).map((b) => `${b.kind}:${b.text}`)).toEqual([
      "paragraph:A freight marketplace matching carriers to shippers.",
      "bullet:Cut deploys to 5 minutes.",
      "row:Technologies: Go, Kubernetes",
    ]);
    const xml = new PizZip(await resumeDocx(doc, "a4", { title: "t", author: "a" })).file("word/document.xml")!.asText();
    expect(xml.indexOf("A freight marketplace")).toBeLessThan(xml.indexOf("Cut deploys"));
    expect(xml.indexOf("Cut deploys")).toBeLessThan(xml.indexOf("Go, Kubernetes"));
  });

  it("still lays out a stored version written as bullets alone", () => {
    const experience = assembled().sections.find((s) => s.key === "experience")!.blocks;
    expect(experience.slice(0, 3).map((b) => b.kind)).toEqual(["entry", "subtitle", "bullet"]);
  });

  it("counts only bullets against the budget and never bounds the Technologies row, on an edit", () => {
    const longRow = `Technologies: ${"Kubernetes, ".repeat(30)}`;
    const content: RenderContent = { sections: [
      { key: "summary", heading: "Summary", blocks: [block("s", "Platform engineer.", "paragraph")] },
      { key: NOW, heading: "E", blocks: [block("c", "Context.", "paragraph"), block("b1", "One."), block("b2", "Two."), { id: "t", kind: "row", text: longRow, factIds: [] }] },
    ] };
    expect(() => validateResumeBounds(content, spec.employers)).not.toThrow();
    expect(resumeOverLimit(content)).toEqual([]);
    expect(() => validateResumeEditShape(content, content)).not.toThrow();
    const converted = { sections: [content.sections[0]!, { ...content.sections[1]!, blocks: [block("c", "Context.", "bullet"), ...content.sections[1]!.blocks.slice(1)] }] };
    expect(() => validateResumeEditShape(converted, content)).toThrow();
  });

  it("sends an over-long context line to be shortened as a context line, not a bullet", () => {
    const content: RenderContent = { sections: [{ key: NOW, heading: "E", blocks: [block("c", "x".repeat(241), "paragraph"), block("b", "One.")] }] };
    expect(resumeOverLimit(content).map((o) => o.kind)).toEqual(["context"]);
  });

  it("names a client the author cleared, on the employer's line and in the rules (issue #177)", () => {
    const named = { ...spec, register: RENDER_DEFINITIONS.english_resume.register, employers: spec.employers.map((e, i) => (i === 0 ? { ...e, namedClients: ["Kakuu Motors"] } : e)) };
    const prompt = buildGenerationPrompt(named);
    expect(prompt).toContain("· clients that may be named: Kakuu Motors");
    expect(prompt).toContain("The one exception is a client the Employers list gives as one that may be named");
    expect(prompt).toContain('never "for a client" or "for an automaker"');
    expect(prompt).toContain("that employer's context line names the client the work served");
    expect(buildGenerationPrompt({ ...spec, register: "R" })).not.toContain("clients that may be named:");
  });

  it("tells the model the context line is its to write and the technology list is not", () => {
    const prompt = buildGenerationPrompt({ ...spec, register: RENDER_DEFINITIONS.english_resume.register });
    expect(prompt).toContain("The first block may be one paragraph, the context line");
    expect(prompt).toContain("each employer's Technologies line");
  });
});
