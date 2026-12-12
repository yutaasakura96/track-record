/**
 * Render gating, proposals, the diff and the download
 * (`docs/11-testing-plan.md` §2.3, §2.7).
 *
 * §2.3 is the leak the entire confidentiality model exists to prevent. The
 * third assertion in it matters as much as the first two: a Private fact is
 * filtered BEFORE the request is built, so it never leaves the database —
 * rather than being filtered out of the response afterwards.
 */
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { harness, settle, stubModel, type Client, type StubModel } from "./helpers/harness";
import {
  CERTIFICATION_FIXTURE,
  EDUCATION_FIXTURE,
  EMPLOYER_FIXTURE,
  PROFILE_FIXTURE,
  ROLE_FIXTURE,
  seedAllowedUser,
  uploadForm,
} from "./helpers/seed";
import { createDb } from "~/server/db/client";
import { employers, facts, renderVersions, roles } from "~/server/db/schema";
import type { Bindings } from "~/server/env";
import { RENDER_DEFINITIONS } from "~/render/spec";
import { identityLines } from "~/render/identity";
import { MOTIVATION_NOTICE, PROSE_SECTION_KEYS } from "~/render/rirekisho";
import { inDocumentOrder } from "~/server/services/render";
import { chaptersOf } from "~/model/generate";
import { EMPLOYER_CHAPTER_PREFIX } from "~/render/chapters";
import { readSheet, type Sheet } from "~/render/sheet";
import type { RenderContent } from "~/shared/render-content";
import { ModelUnavailableError } from "~/model/types";
import { factEvidence } from "~/server/services/evidence";
import type { FactEvidence } from "~/shared/evidence";

interface Fact {
  id: string;
  claim: string;
  provenance: string;
  disclosure: string;
}

interface RenderRow {
  kind: string;
  status: "never_generated" | "up_to_date" | "stale" | "proposal_pending" | "proposal_generating";
  currentVersionId: string | null;
  currentVersionNo: number | null;
  newFactsSince: number | null;
  withdrawnFactsSince: number | null;
  pendingProposalId: string | null;
}

const SOURCE = [
  "Nightly batch runtime fell from 6 hours to 90 minutes.",
  "The team adopted trunk-based development that quarter.",
  "Latency on the public tracking route dropped after the rewrite.",
  "The ledger schema for the client was named acme_settlement_v2.",
].join("\n\n");

let model: StubModel;
let client: Client;

beforeEach(async () => {
  model = stubModel();
  client = harness(model).as(await seedAllowedUser());
  await client.put("/api/profile", PROFILE_FIXTURE);
});

/**
 * Builds the record §2.3 describes: a Measured/Public fact, an
 * Attested/Restricted fact, a Generated/Public fact accepted deliberately, and
 * a Measured/Private fact.
 */
async function seedRecord() {
  const employer = (await (await client.post("/api/employers", EMPLOYER_FIXTURE)).json()) as { id: string };
  // An English résumé's job header needs a title, so the job holds a role.
  await client.post("/api/roles", { ...ROLE_FIXTURE, employerId: employer.id });
  model.extractions = [
    [
      {
        claim: "Reduced nightly batch runtime from 6 hours to 90 minutes",
        quote: "Nightly batch runtime fell from 6 hours to 90 minutes.",
        technologies: ["Airflow"],
      },
      {
        claim: "Introduced trunk-based development",
        quote: "The team adopted trunk-based development that quarter.",
        technologies: [],
      },
      {
        claim: "Improved public route latency by around 30%",
        quote: "Latency on the public tracking route dropped after the rewrite.",
        technologies: [],
      },
      {
        claim: "Owned the client settlement ledger schema",
        quote: "The ledger schema for the client was named acme_settlement_v2.",
        technologies: ["PostgreSQL"],
      },
    ],
  ];

  const created = (await (
    await client.request("/api/imports", { method: "POST", body: uploadForm(SOURCE) })
  ).json()) as { importId: string };
  await settle();

  const { items } = await client.json<{ items: Fact[] }>(
    `/api/facts?importId=${created.importId}`,
  );
  const byClaim = (fragment: string) => items.find((f) => f.claim.includes(fragment))!;

  const measuredPublic = byClaim("nightly batch");
  const attestedRestricted = byClaim("trunk-based");
  const generatedPublic = byClaim("public route latency");
  const measuredPrivate = byClaim("settlement ledger");

  await client.patch(`/api/facts/${measuredPublic.id}`, {
    provenance: "measured",
    disclosure: "public",
  });
  await client.patch(`/api/facts/${attestedRestricted.id}`, {
    provenance: "attested",
    disclosure: "restricted",
  });
  await client.patch(`/api/facts/${generatedPublic.id}`, { disclosure: "public" });
  await client.patch(`/api/facts/${measuredPrivate.id}`, {
    provenance: "measured",
    disclosure: "private",
  });

  for (const fact of [measuredPublic, attestedRestricted, generatedPublic, measuredPrivate]) {
    await client.post(`/api/facts/${fact.id}/accept`);
  }

  return { measuredPublic, attestedRestricted, generatedPublic, measuredPrivate, importId: created.importId };
}

/** `experience` is the section a version made before the job-keyed layout held its bullets in. */
function resumeFrom(blocks: { text: string; factIds: string[] }[], key: "projects" | "experience" = "projects"): RenderContent {
  return {
    sections: [
      {
        key,
        heading: key === "projects" ? "Projects" : "Experience",
        blocks: blocks.map((b, i) => ({ id: `blk_${i + 1}`, kind: "bullet" as const, ...b })),
      },
    ],
  };
}

async function generate(content: RenderContent | Error) {
  model.generations = [content as RenderContent];
  const response = await client.post("/api/renders/english_resume/generate");
  await settle();
  return response;
}

/**
 * The 履歴書's two prose cells, under the keys `PROSE_SECTION_KEYS` fixes. Every
 * Japanese fixture here is INVENTED and visibly so.
 */
function rirekishoFrom(motivation: string, factIds: string[], kibou = "貴社規定に従います。"): RenderContent {
  return {
    sections: [
      {
        key: "motivation",
        heading: "志望動機・特技・アピールポイントなど",
        blocks: [{ id: "blk_1", kind: "paragraph", text: motivation, factIds }],
      },
      {
        key: "kibou",
        heading: "本人希望欄",
        blocks: [{ id: "blk_2", kind: "paragraph", text: kibou, factIds: [] }],
      },
    ],
  };
}

async function generateRirekisho(content: RenderContent) {
  model.generations = [content];
  const response = await client.post("/api/renders/rirekisho/generate");
  await settle();
  return response;
}

describe("what generation is given", () => {
  it("never sends a Private fact to the model", async () => {
    const record = await seedRecord();
    await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]));

    const sent = model.generationInputs.at(-1)!;
    const sentIds = sent.facts.map((f) => f.id);
    expect(sentIds).not.toContain(record.measuredPrivate.id);
    // Not merely absent by id — the claim itself never left the database.
    expect(JSON.stringify(sent.facts)).not.toContain("settlement ledger");
    expect(JSON.stringify(sent.facts)).not.toContain("acme_settlement_v2");
  });

  it("never sends a Generated fact to the model", async () => {
    const record = await seedRecord();
    await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]));

    const sent = model.generationInputs.at(-1)!;
    expect(sent.facts.map((f) => f.id)).not.toContain(record.generatedPublic.id);
    expect(sent.facts.every((f) => f.provenance !== "generated")).toBe(true);
  });

  it("does send the Measured and Restricted facts", async () => {
    const record = await seedRecord();
    await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]));

    const sentIds = model.generationInputs.at(-1)!.facts.map((f) => f.id);
    expect(sentIds).toContain(record.measuredPublic.id);
    expect(sentIds).toContain(record.attestedRestricted.id);
  });

  it("never sends source document text", async () => {
    await seedRecord();
    await generate(resumeFrom([{ text: "A bullet", factIds: [] }]));
    const sent = JSON.stringify(model.generationInputs.at(-1));
    expect(sent).not.toContain("Nightly batch runtime fell from");
  });

  it("reports withheld facts as a count and nothing else", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const proposal = await client.json<{
      withheld: { privateFactCount: number; generatedFactCount: number };
    }>(`/api/proposals/${created.proposalId}`);

    expect(proposal.withheld.privateFactCount).toBe(1);
    expect(proposal.withheld.generatedFactCount).toBe(1);
    expect(JSON.stringify(proposal)).not.toContain("settlement ledger");
  });

  it("strips a fact id the model returned but was never given", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id, record.measuredPrivate.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const download = await (
      await client.get("/api/renders/english_resume/download?format=md")
    ).text();
    expect(download).not.toContain(record.measuredPrivate.id);
  });
});

/**
 * The direction a document reads in belongs to the document, not to the record
 * (`docs/06`, 2026-09-07). Before that, it lived in the queries: the résumé
 * printed experience and certifications newest-first and education oldest-first,
 * because `educations` is queried ascending for 学歴 and the other two
 * descending. One document, two directions.
 */
describe("the order a document reads in", () => {
  it("hands the résumé every dated list newest-first", async () => {
    await seedRecord();
    // A row recorded only by the month it finished — the case migration 0005
    // exists for. `vocational` rather than a school rung so that the register
    // would actually print it: this asserts the order of the list, and a list
    // whose rows the résumé drops would assert nothing a reader sees.
    await client.post("/api/educations", {
      ...EDUCATION_FIXTURE,
      institution: "Sakaide Technical College",
      startedOn: null,
      endedOn: "2013-03-01",
      outcome: "completed",
      level: "vocational",
    });
    await client.post("/api/educations", EDUCATION_FIXTURE);
    await client.post("/api/educations", {
      ...EDUCATION_FIXTURE,
      institution: "Midorikawa Graduate School",
      startedOn: "2017-04-01",
      endedOn: "2019-03-01",
      level: "postgraduate",
    });
    await client.post("/api/certifications", CERTIFICATION_FIXTURE);
    await client.post("/api/certifications", {
      ...CERTIFICATION_FIXTURE,
      name: "Database Specialist",
      nameJa: "データベーススペシャリスト試験",
      issuedOn: "2021-06-01",
    });

    await generate(resumeFrom([{ text: "A bullet", factIds: [] }]));
    const sent = model.generationInputs.at(-1)!.spec;

    // Newest first, and the undated-start row sits at the month it does have
    // rather than at whichever end nulls sort to.
    expect(sent.educations.map((e) => e.institution)).toEqual([
      "Midorikawa Graduate School",
      "Midorikawa Institute of Technology",
      "Sakaide Technical College",
    ]);
    // The same direction, from a list whose query runs the other way round.
    expect(sent.certifications.map((c) => c.name)).toEqual([
      "Database Specialist",
      "Applied Information Technology Engineer",
    ]);
  });

  /**
   * `issued_on` is nullable and the query runs `desc`, which sorts nulls FIRST.
   * Until 2026-09-07 that put an undated licence at the head of the résumé's
   * certifications list, displacing the most recent real one from the only
   * position in that list a reader weighs.
   */
  it("reads a certification with no issue date last", async () => {
    await seedRecord();
    await client.post("/api/certifications", CERTIFICATION_FIXTURE);
    await client.post("/api/certifications", {
      ...CERTIFICATION_FIXTURE,
      name: "Ordinary Driving Licence",
      nameJa: "普通自動車第一種運転免許",
      issuedOn: null,
    });
    await client.post("/api/certifications", {
      ...CERTIFICATION_FIXTURE,
      name: "Database Specialist",
      issuedOn: "2021-06-01",
    });

    await generate(resumeFrom([{ text: "A bullet", factIds: [] }]));
    const sent = model.generationInputs.at(-1)!.spec;

    // The dated rows keep their direction, and the undated one is behind both
    // rather than in front of them.
    expect(sent.certifications.map((c) => c.name)).toEqual([
      "Database Specialist",
      "Applied Information Technology Engineer",
      "Ordinary Driving Licence",
    ]);
  });

  /**
   * Why that rule is at the boundary and not in the query: null placement flips
   * with the list. Nulls sort first in `desc` and last in `asc`, so a
   * query-level fix reads correctly for the résumé and puts the undated row at
   * the HEAD of the 履歴書's 免許・資格 — the same defect, mirrored.
   */
  it("keeps an undated row at the tail whichever direction the document reads", () => {
    const rows = [{ on: null }, { on: "2021-06-01" }, { on: "2019-06-01" }];
    const dateOf = (row: { on: string | null }) => row.on;

    expect(inDocumentOrder(rows, "newest_first", "newest_first", dateOf)).toEqual([
      { on: "2021-06-01" },
      { on: "2019-06-01" },
      { on: null },
    ]);
    expect(inDocumentOrder(rows, "newest_first", "oldest_first", dateOf)).toEqual([
      { on: "2019-06-01" },
      { on: "2021-06-01" },
      { on: null },
    ]);
  });

  it("states a direction on every render that can be generated", () => {
    for (const definition of Object.values(RENDER_DEFINITIONS)) {
      if (!definition.buildable) continue;
      expect(definition.chronology, `${definition.kind} states no chronology`).not.toBeNull();
    }
  });

  /**
   * The failure this exists to prevent is a specific one: `buildable` flipped
   * ahead of the register, so the first press of the button spends a real
   * generation on an empty prompt and produces a document from nothing
   * (`docs/06`, 2026-09-09).
   */
  it("states a register on every render that can be generated", () => {
    for (const definition of Object.values(RENDER_DEFINITIONS)) {
      if (!definition.buildable) continue;
      expect(definition.register.trim(), `${definition.kind} has an empty register`).not.toBe("");
    }
  });

  it("names both prose keys in the 履歴書 register, which is the reader's contract", () => {
    // `PROSE_SECTION_KEYS` is the reader's half; a register that emitted other
    // keys would produce a proposal whose cells are silently empty.
    const register = RENDER_DEFINITIONS.rirekisho.register;
    for (const key of Object.values(PROSE_SECTION_KEYS)) expect(register).toContain(`"${key}"`);
  });
});

describe("generation is blocked rather than producing an empty document", () => {
  it("blocks a job with no city or no titled role, naming each and what it lacks, before the model call", async () => {
    await seedRecord();
    const { items } = await client.json<{ items: { id: string }[] }>("/api/employers");
    await client.patch(`/api/employers/${items[0]!.id}`, { city: null });
    const bare = (await (
      await client.post("/api/employers", {
        ...EMPLOYER_FIXTURE,
        nameJa: "株式会社ミナト計測",
        nameLatin: "Minato Instruments K.K.",
        startedOn: "2018-04-01",
        endedOn: "2022-03-01",
      })
    ).json()) as { id: string };
    // A role whose only title is blank is no title at all.
    await client.post("/api/roles", { employerId: bare.id, startedOn: "2018-04-01", titleLatin: null, titleJa: null });

    const response = await client.post("/api/renders/english_resume/generate");
    expect(response.status).toBe(428);
    const body = (await response.json()) as {
      error: { code: string; message: string; details: { fields: string[]; jobHeaders: unknown[] } };
    };
    expect(body.error.code).toBe("precondition_failed");
    expect(body.error.message).toBe(
      "Every job on the English résumé is headed by its city and title. Aozora Logistics K.K. needs a city; Minato Instruments K.K. needs a role with a title.",
    );
    expect(body.error.details).toEqual({
      fields: ["employers"],
      jobHeaders: [
        { employerId: items[0]!.id, name: "Aozora Logistics K.K.", missing: ["city"] },
        { employerId: bare.id, name: "Minato Instruments K.K.", missing: ["role"] },
      ],
    });
    expect(model.generationInputs).toHaveLength(0);
  });

  it("blocks an employer-attached project without a Latin-script name before the model call", async () => {
    await seedRecord();
    const { items } = await client.json<{ items: { id: string }[] }>("/api/employers");
    const created = await client.post("/api/projects", { name: "Проект", employerId: items[0]!.id });
    expect(created.status).toBe(201);

    const response = await client.post("/api/renders/english_resume/generate");
    expect(response.status).toBe(428);
    expect(((await response.json()) as { error: { message: string } }).error.message).toMatch(/Latin-script name for project/);
    expect(model.generationInputs).toHaveLength(0);
  });

  it("blocks below-university education without a Latin-script name before the model call", async () => {
    await seedRecord();
    const created = await client.post("/api/educations", {
      ...EDUCATION_FIXTURE,
      institution: "Школа",
      level: "secondary_upper",
    });
    expect(created.status).toBe(201);

    const response = await client.post("/api/renders/english_resume/generate");
    expect(response.status).toBe(428);
    expect(((await response.json()) as { error: { message: string } }).error.message).toMatch(/Latin-script name for education/);
    expect(model.generationInputs).toHaveLength(0);
  });

  it("refuses a 履歴書 over a placeholder phone or 未入力 address, naming the fields, before the model call (issue #177)", async () => {
    await seedRecord();
    await client.put("/api/profile", { ...PROFILE_FIXTURE, phone: "000-0000-0000", address: "（未入力）" });
    const response = await client.post("/api/renders/rirekisho/generate");
    expect(response.status).toBe(428);
    const body = (await response.json()) as { error: { code: string; message: string; details: { fields: string[] } } };
    expect(body.error.code).toBe("precondition_failed");
    expect(body.error.message).toBe("The 履歴書 would print a placeholder for your phone, address. Enter the real value in your profile first.");
    expect(body.error.details.fields).toEqual(["phone", "address"]);
    expect(model.generationInputs).toHaveLength(0);
    // The English résumé never prints either, and is not held to them.
    expect((await client.post("/api/renders/english_resume/generate")).status).toBe(202);
  });

  it("refuses a hand edit that names a client not cleared to be named (issue #177)", async () => {
    const record = await seedRecord();
    const created = (await (await generate(resumeFrom([{ text: "Rebuilt a ledger", factIds: [record.measuredPublic.id] }]))).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    await client.post("/api/projects", { name: "Ledger rebuild", clientNames: "Kakuu Motors" });
    const v1 = (await client.json<{ items: { kind: string; currentVersionId: string }[] }>("/api/renders")).items.find((r) => r.kind === "english_resume")!.currentVersionId;
    const { content } = await client.json<{ content: RenderContent }>(`/api/renders/english_resume/versions/${v1}`);
    const withText = (text: string) => ({ sections: content.sections.map((s) => ({ ...s, blocks: s.blocks.map((b) => ({ ...b, text })) })) });

    const naming = await client.post("/api/renders/english_resume/versions", { basedOnVersionId: v1, content: withText("Rebuilt the kakuu motors ledger") });
    expect(naming.status).toBe(422);
    expect(((await naming.json()) as { error: { message: string } }).error.message).toMatch(/names a client you have not cleared/);
    const general = await client.post("/api/renders/english_resume/versions", { basedOnVersionId: v1, content: withText("Rebuilt an automaker's ledger") });
    expect(general.status).toBe(201);
  });

  it("gives the résumé the curation for its Technologies lines, and an employer's named clients to the prompt (issue #177)", async () => {
    const record = await seedRecord();
    const { items } = await client.json<{ items: { id: string }[] }>("/api/employers");
    expect((await client.patch(`/api/employers/${items[0]!.id}`, { namedClients: " Kakuu Motors \n\n架空自動車" })).status).toBe(200);
    await client.put("/api/skills/curation", { groups: [{ name: "Batch work", skills: ["Airflow"] }] });
    await generate(resumeFrom([{ text: "Cut nightly batch runtime", factIds: [record.measuredPublic.id] }]));
    const sent = model.generationInputs.at(-1)!.spec;
    expect(sent.stackCuration).toEqual([{ name: "Batch work", nameJa: null, skills: ["Airflow"] }]);
    expect(sent.curatedSkills).toBeNull();
    expect(sent.employers[0]!.namedClients).toEqual(["Kakuu Motors", "架空自動車"]);
  });

  it("states the reason when nothing has been accepted", async () => {
    const response = await client.post("/api/renders/english_resume/generate");
    expect(response.status).toBe(428);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("precondition_failed");
    expect(body.error.message).toMatch(/no accepted facts/i);
  });

  it("states the reason when every accepted fact is excluded", async () => {
    model.extractions = [
      [
        {
          claim: "Owned the client settlement ledger schema",
          quote: "The ledger schema for the client was named acme_settlement_v2.",
          technologies: [],
        },
      ],
    ];
    const created = (await (
      await client.request("/api/imports", { method: "POST", body: uploadForm(SOURCE) })
    ).json()) as { importId: string };
    await settle();
    const { items } = await client.json<{ items: Fact[] }>(`/api/facts?importId=${created.importId}`);
    await client.post(`/api/facts/${items[0]!.id}/accept`);

    const response = await client.post("/api/renders/english_resume/generate");
    expect(response.status).toBe(428);
    expect(((await response.json()) as { error: { message: string } }).error.message).toMatch(
      /unverified or private/i,
    );
  });
});

describe("the proposal", () => {
  it("shows as pending on a document that has never had a version accepted", async () => {
    const record = await seedRecord();
    const first = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime to 3 hours", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const renders = await client.json<{ items: RenderRow[] }>("/api/renders");
    const resume = renders.items.find((r) => r.kind === "english_resume")!;
    expect(resume.currentVersionNo).toBeNull();
    expect(resume.status).toBe("proposal_pending");
    expect(resume.pendingProposalId).toBe(first.proposalId);
  });

  it("shows as still generating, not as waiting, until the document lands", async () => {
    const record = await seedRecord();
    let land!: () => void;
    const held = new Promise<void>((resolve) => (land = resolve));
    const generateRender = model.generateRender;
    model.generateRender = async (...args) => {
      await held;
      return generateRender(...args);
    };
    model.generations = [
      resumeFrom([{ text: "Reduced nightly batch runtime to 3 hours", factIds: [record.measuredPublic.id] }]),
    ];
    const resume = async () =>
      (await client.json<{ items: RenderRow[] }>("/api/renders")).items.find((r) => r.kind === "english_resume")!;

    const { proposalId } = (await (await client.post("/api/renders/english_resume/generate")).json()) as {
      proposalId: string;
    };
    try {
      expect(await resume()).toMatchObject({ status: "proposal_generating", pendingProposalId: proposalId });
      expect((await client.request(`/api/proposals/${proposalId}/diff`)).status).toBe(409);
    } finally {
      land();
      await settle();
    }

    expect(await resume()).toMatchObject({ status: "proposal_pending", pendingProposalId: proposalId });
  });

  it("is a proposal rather than a replacement, and shows as a diff", async () => {
    const record = await seedRecord();
    const first = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime to 3 hours", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${first.proposalId}/accept`);

    const second = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime to 90 minutes", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    // The stored version is untouched until the proposal is accepted.
    const renders = await client.json<{ items: RenderRow[] }>("/api/renders");
    const resume = renders.items.find((r) => r.kind === "english_resume")!;
    expect(resume.currentVersionNo).toBe(1);
    expect(resume.status).toBe("proposal_pending");
    expect(resume.pendingProposalId).toBe(second.proposalId);

    const diff = await client.json<{
      additions: number;
      removals: number;
      changes: {
        tokens: { op: string; text: string }[];
        rationale: { kind: string; text: string; factIds: string[] };
      }[];
    }>(`/api/proposals/${second.proposalId}/diff`);

    expect(diff.changes.length).toBeGreaterThan(0);
    const change = diff.changes[0]!;
    // Word-level, not line-level: the unchanged opening survives as `equal`.
    expect(change.tokens.some((t) => t.op === "equal" && t.text.includes("Reduced"))).toBe(true);
    expect(change.tokens.some((t) => t.op === "remove" && t.text.includes("3 hours"))).toBe(true);
    expect(change.tokens.some((t) => t.op === "add" && t.text.includes("90 minutes"))).toBe(true);

    // Every change states where it came from. A change with no rationale is a defect.
    for (const c of diff.changes) {
      expect(c.rationale.text.length).toBeGreaterThan(0);
      expect(c.rationale.kind).toBeTruthy();
    }
  });

  it("sends the document itself with a first version's diff, and only then", async () => {
    const record = await seedRecord();
    const first = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime to 3 hours", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const firstDiff = await client.json<{
      preview: { title: string; page: { title?: string | null; stamp: string | null; name: string; contact: string[]; sections: { heading: string; blocks: { text: string }[] }[] } } | null;
      changes: { target: string }[];
    }>(`/api/proposals/${first.proposalId}/diff`);
    expect(firstDiff.preview?.title).toBe("Résumé (English)");
    expect(firstDiff.preview?.page.title).toBeNull();
    expect(firstDiff.preview?.page.name).toBe(PROFILE_FIXTURE.nameLatin);
    expect(firstDiff.preview?.page.contact).toContain(PROFILE_FIXTURE.email);
    expect(firstDiff.preview?.page.stamp).toBeNull();
    expect(firstDiff.preview?.page.sections.flatMap((s) => s.blocks.map((b) => b.text))).toContain(
      "Reduced nightly batch runtime to 3 hours",
    );
    // Its headings are changes too, so a screen that did read them would see them.
    expect(firstDiff.changes.some((c) => c.target === "heading")).toBe(true);

    await client.post(`/api/proposals/${first.proposalId}/accept`);
    const second = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime to 90 minutes", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    // Since #213 a regeneration carries its document too, so the review opens on it.
    const secondDiff = await client.json<typeof firstDiff>(`/api/proposals/${second.proposalId}/diff`);
    expect(secondDiff.preview?.page.sections.flatMap((s) => s.blocks.map((b) => b.text))).toContain(
      "Reduced nightly batch runtime to 90 minutes",
    );
    expect(secondDiff.changes.length).toBeGreaterThan(0);
  });

  it("cites the facts and the source line behind a change", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const diff = await client.json<{
      changes: { target: string; rationale: { kind: string; text: string; factIds: string[] } }[];
    }>(`/api/proposals/${created.proposalId}/diff`);

    const rationale = diff.changes.find((change) => change.target === "block")!.rationale;
    expect(rationale.kind).toBe("from_facts");
    expect(rationale.factIds).toContain(record.measuredPublic.id);
    expect(rationale.text).toMatch(/L\d+/);
    // The pointer, never the passage.
    expect(rationale.text).not.toContain("Nightly batch runtime fell");
  });

  it("accepts as a whole and leaves no per-change endpoint", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const accepted = (await (
      await client.post(`/api/proposals/${created.proposalId}/accept`)
    ).json()) as { newVersionNo: number };
    expect(accepted.newVersionNo).toBe(1);

    // Deciding it twice cannot produce two outcomes.
    const again = await client.post(`/api/proposals/${created.proposalId}/accept`);
    expect(again.status).toBe(409);
  });

  it("refuses a second generation while one is waiting", async () => {
    const record = await seedRecord();
    const waiting = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const response = await generate(resumeFrom([{ text: "A second bullet", factIds: [record.measuredPublic.id] }]));
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { message: string; details: { proposalId: string } } };
    expect(body.error.message).toContain("proposal");
    expect(body.error.details.proposalId).toBe(waiting.proposalId);

    // No second proposal was made behind the refusal.
    const proposals = await client.json<{ items: { id: string }[] }>("/api/proposals?kind=english_resume");
    expect(proposals.items.map((p) => p.id)).toEqual([waiting.proposalId]);
  });

  it("refuses the loser of two simultaneous generations at 409, naming the winner", async () => {
    const record = await seedRecord();
    const content = resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]);
    // Two, so that if both got through, neither would fail for want of a stubbed answer.
    model.generations = [content, content];

    const responses = await Promise.all([
      client.post("/api/renders/english_resume/generate"),
      client.post("/api/renders/english_resume/generate"),
    ]);
    await settle();
    expect(responses.map((r) => r.status).sort()).toEqual([202, 409]);

    const winner = (await responses.find((r) => r.status === 202)!.json()) as { proposalId: string };
    const loser = (await responses.find((r) => r.status === 409)!.json()) as {
      error: { code: string; details: { proposalId: string } };
    };
    expect(loser.error.code).toBe("conflict");
    expect(loser.error.details.proposalId).toBe(winner.proposalId);

    const proposals = await client.json<{ items: { id: string }[] }>("/api/proposals?kind=english_resume");
    expect(proposals.items.map((p) => p.id)).toEqual([winner.proposalId]);
  });

  it("leaves the stored version byte-identical when dismissed", async () => {
    const record = await seedRecord();
    const first = (await (
      await generate(resumeFrom([{ text: "First version bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${first.proposalId}/accept`);
    const before = await (await client.get("/api/renders/english_resume/download?format=md")).text();

    const second = (await (
      await generate(resumeFrom([{ text: "Wholly different bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${second.proposalId}/dismiss`);

    const after = await (await client.get("/api/renders/english_resume/download?format=md")).text();
    expect(after).toBe(before);

    // Retained rather than deleted — the decision is recoverable.
    const dismissed = await client.json<{ status: string }>(`/api/proposals/${second.proposalId}`);
    expect(dismissed.status).toBe("dismissed");
  });

  it("says nothing changed rather than showing an empty diff", async () => {
    const record = await seedRecord();
    const content = resumeFrom([{ text: "Identical bullet", factIds: [record.measuredPublic.id] }]);
    const first = (await (await generate(content)).json()) as { proposalId: string };
    await client.post(`/api/proposals/${first.proposalId}/accept`);

    const second = (await (await generate(content)).json()) as { proposalId: string };
    const proposal = await client.json<{ unchanged: boolean }>(`/api/proposals/${second.proposalId}`);
    expect(proposal.unchanged).toBe(true);

    const diff = await client.json<{ changes: unknown[] }>(
      `/api/proposals/${second.proposalId}/diff`,
    );
    expect(diff.changes).toHaveLength(0);
  });

  it("marks a same-document proposal in the list against the version it was written for, after a later version", async () => {
    const record = await seedRecord();
    const content = resumeFrom([{ text: "Identical bullet", factIds: [record.measuredPublic.id] }]);
    const first = (await (await generate(content)).json()) as { proposalId: string };
    await client.post(`/api/proposals/${first.proposalId}/accept`);
    const same = (await (await generate(content)).json()) as { proposalId: string };
    await client.post(`/api/proposals/${same.proposalId}/dismiss`);
    const different = (await (
      await generate(resumeFrom([{ text: "Wholly different bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${different.proposalId}/dismiss`);
    // A newer version makes the same-document proposal differ from the CURRENT one.
    const third = (await (
      await generate(resumeFrom([{ text: "A third bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${third.proposalId}/accept`);

    const { items } = await client.json<{ items: { id: string; noChange: boolean }[] }>("/api/proposals?kind=english_resume");
    expect(Object.fromEntries(items.map((item) => [item.id, item.noChange]))).toEqual({
      [first.proposalId]: false,
      [same.proposalId]: true,
      [different.proposalId]: false,
      [third.proposalId]: false,
    });
  });
});

describe("a failure never destroys a stored version", () => {
  it("keeps the current version readable when the model is unavailable", async () => {
    const record = await seedRecord();
    const first = (await (
      await generate(resumeFrom([{ text: "A good bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${first.proposalId}/accept`);
    const before = await (await client.get("/api/renders/english_resume/download?format=md")).text();

    model.generations = [new ModelUnavailableError("The model service returned 529.")];
    const failed = (await (await client.post("/api/renders/english_resume/generate")).json()) as {
      proposalId: string;
    };
    await settle();

    const proposal = await client.json<{
      generationStatus: string;
      error: { code: string; message: string } | null;
    }>(`/api/proposals/${failed.proposalId}`);
    expect(proposal.generationStatus).toBe("failed");
    expect(proposal.error?.message).toMatch(/529/);

    const after = await (await client.get("/api/renders/english_resume/download?format=md")).text();
    expect(after).toBe(before);
  });

  it("lets the author generate again after a generation failed", async () => {
    const record = await seedRecord();
    const failed = (await (
      await generate(new ModelUnavailableError("The model service returned 529."))
    ).json()) as { proposalId: string };
    expect(
      (await client.json<{ generationStatus: string }>(`/api/proposals/${failed.proposalId}`)).generationStatus,
    ).toBe("failed");

    const retry = await generate(resumeFrom([{ text: "A good bullet", factIds: [record.measuredPublic.id] }]));
    expect(retry.status).toBe(202);
  });

  it("does not hold a document pending on a proposal whose generation failed", async () => {
    await seedRecord();
    await generate(new ModelUnavailableError("The model service returned 529."));

    const renders = await client.json<{ items: RenderRow[] }>("/api/renders");
    const resume = renders.items.find((r) => r.kind === "english_resume")!;
    expect(resume.status).toBe("never_generated");
    expect(resume.pendingProposalId).toBeNull();
  });
});

describe("documents and downloads", () => {
  it("reports never_generated as distinct from up_to_date", async () => {
    const renders = await client.json<{ items: RenderRow[] }>("/api/renders");
    expect(renders.items).toHaveLength(5);
    expect(renders.items.every((r) => r.status === "never_generated")).toBe(true);
    expect(renders.items.every((r) => r.newFactsSince === null)).toBe(true);
  });

  it("counts the new facts that have arrived since a render was generated", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    let resume = (await client.json<{ items: RenderRow[] }>("/api/renders")).items.find(
      (r) => r.kind === "english_resume",
    )!;
    expect(resume.status).toBe("up_to_date");
    expect(resume.newFactsSince).toBe(0);

    // A fifth fact enters the record. It has to be a genuinely new claim about a
    // genuinely new passage: a re-offer of one already judged is suppressed, and
    // suppression is the behaviour a different test covers.
    model.extractions = [
      [
        {
          claim: "Added read replicas for reporting",
          quote: "A later pass added read replicas for reporting.",
          technologies: [],
        },
      ],
    ];
    const another = (await (
      await client.request("/api/imports", {
        method: "POST",
        body: uploadForm("A later pass added read replicas for reporting.\n", "second.md"),
      })
    ).json()) as { importId: string };
    await settle();
    const more = await client.json<{ items: Fact[] }>(`/api/facts?importId=${another.importId}`);
    for (const fact of more.items) await client.post(`/api/facts/${fact.id}/accept`);

    // Accepted as the importer left it, Generated and Private, a fact reaches
    // no document: updating would give the same document, so nothing is new.
    const read = async () => {
      const [renders, overview] = await Promise.all([
        client.json<{ items: RenderRow[] }>("/api/renders"),
        client.json<{ documents: RenderRow[] }>("/api/overview"),
      ]);
      const row = renders.items.find((r) => r.kind === "english_resume")!;
      // Home reads the same rows through the overview.
      expect(overview.documents.find((r) => r.kind === "english_resume")).toEqual(row);
      return row;
    };
    resume = await read();
    expect(resume.status).toBe("up_to_date");
    expect(resume.newFactsSince).toBe(0);

    // Disclosed but still Generated, it is still not one a document may use.
    for (const fact of more.items) await client.patch(`/api/facts/${fact.id}`, { disclosure: "public" });
    resume = await read();
    expect(resume.status).toBe("up_to_date");
    expect(resume.newFactsSince).toBe(0);

    // Confirmed, it is, and the document is out of date by it.
    for (const fact of more.items) {
      await client.post(`/api/facts/${fact.id}/regrade`, { provenance: "attested" });
    }
    resume = await read();
    expect(resume.status).toBe("stale");
    expect(resume.newFactsSince).toBe(more.items.length);
  });

  /**
   * Issue #62. One fact leaves the usable set and another enters it, so the
   * count is what it was when the version was made and the set is not.
   */
  it("is out of date when a fact it was generated from is withheld and another arrives", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.attestedRestricted.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const read = async () => {
      const [renders, overview] = await Promise.all([
        client.json<{ items: RenderRow[] }>("/api/renders"),
        client.json<{ documents: RenderRow[] }>("/api/overview"),
      ]);
      const row = renders.items.find((r) => r.kind === "english_resume")!;
      expect(overview.documents.find((r) => r.kind === "english_resume")).toEqual(row);
      return row;
    };
    let resume = await read();
    expect(resume.status).toBe("up_to_date");
    expect(resume.newFactsSince).toBe(0);
    expect(resume.withdrawnFactsSince).toBe(0);

    // Withheld alone, it is already a different document.
    await client.patch(`/api/facts/${record.attestedRestricted.id}`, { disclosure: "private" });
    resume = await read();
    expect(resume.status).toBe("stale");
    expect(resume.newFactsSince).toBe(0);
    expect(resume.withdrawnFactsSince).toBe(1);

    // Two usable facts again, as at generation, and not the same two.
    await client.post(`/api/facts/${record.generatedPublic.id}/regrade`, { provenance: "attested" });
    resume = await read();
    expect(resume.status).toBe("stale");
    expect(resume.newFactsSince).toBe(1);
    expect(resume.withdrawnFactsSince).toBe(1);

    // Put back as they were, the set is the one the version was made from.
    await client.patch(`/api/facts/${record.attestedRestricted.id}`, { disclosure: "restricted" });
    await client.post(`/api/facts/${record.generatedPublic.id}/regrade`, { provenance: "generated" });
    resume = await read();
    expect(resume.status).toBe("up_to_date");
  });

  const resumeRow = async () =>
    (await client.json<{ items: RenderRow[] }>("/api/renders")).items.find(
      (r) => r.kind === "english_resume",
    )!;

  /**
   * The set is the one generation read, not the one standing when the author
   * got round to accepting. A fact that became usable in between is in no
   * sentence of the version, and the count taken at accept called it used.
   */
  it("is out of date by a fact that became usable while its proposal waited", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/facts/${record.generatedPublic.id}/regrade`, { provenance: "attested" });
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const resume = await resumeRow();
    expect(resume.status).toBe("stale");
    expect(resume.newFactsSince).toBe(1);
    expect(resume.withdrawnFactsSince).toBe(0);
  });

  /**
   * An edit consumes no facts and a restore brings its content's era with it,
   * so both carry the set of the version they were made from, and the next
   * proposal says why it was made.
   */
  it("carries the set through an edit and a restore, and gives it as the reason", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime", factIds: [record.measuredPublic.id] },
          { text: "From six hours to ninety minutes", factIds: [record.measuredPublic.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    await client.patch(`/api/facts/${record.attestedRestricted.id}`, { disclosure: "private" });
    await client.post(`/api/facts/${record.generatedPublic.id}/regrade`, { provenance: "attested" });

    const v1 = (await resumeRow()).currentVersionId!;
    const { content } = await client.json<{ content: RenderContent }>(
      `/api/renders/english_resume/versions/${v1}`,
    );
    const edited = await client.post("/api/renders/english_resume/versions", {
      basedOnVersionId: v1,
      content: { sections: content.sections.map((s) => ({ ...s, blocks: s.blocks.slice(0, 1) })) },
    });
    expect(edited.status).toBe(201);
    let resume = await resumeRow();
    expect(resume.currentVersionNo).toBe(2);
    expect([resume.status, resume.newFactsSince, resume.withdrawnFactsSince]).toEqual(["stale", 1, 1]);

    const restored = await client.post(`/api/renders/english_resume/versions/${v1}/restore`);
    expect(restored.status).toBe(201);
    resume = await resumeRow();
    expect(resume.currentVersionNo).toBe(3);
    expect([resume.status, resume.newFactsSince, resume.withdrawnFactsSince]).toEqual(["stale", 1, 1]);

    await generate(resumeFrom([{ text: "A bullet", factIds: [record.measuredPublic.id] }]));
    const { items } = await client.json<{ items: { reason: string }[] }>(
      "/api/proposals?kind=english_resume",
    );
    expect(items[0]!.reason).toBe(
      "Regenerated after 1 new fact entered your record and 1 fact could no longer be used",
    );
  });

  /**
   * A version made before migration 0014 has no recorded set, and nothing it
   * could be rebuilt from. It keeps the count difference, blind spot included
   * (`docs/06`, 2026-10-06), until the document is next generated.
   */
  it("keeps the count rule for a version with no recorded set", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.attestedRestricted.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    // The row as migration 0014 leaves one that was already there.
    await createDb((env as unknown as Bindings).DATABASE_URL)
      .update(renderVersions)
      .set({ usableFactIds: null });

    await client.patch(`/api/facts/${record.attestedRestricted.id}`, { disclosure: "private" });
    await client.post(`/api/facts/${record.generatedPublic.id}/regrade`, { provenance: "attested" });
    let resume = await resumeRow();
    expect([resume.status, resume.newFactsSince, resume.withdrawnFactsSince]).toEqual(["up_to_date", 0, 0]);

    await client.patch(`/api/facts/${record.attestedRestricted.id}`, { disclosure: "restricted" });
    resume = await resumeRow();
    expect([resume.status, resume.newFactsSince, resume.withdrawnFactsSince]).toEqual(["stale", 1, 0]);

    // Generated again, it has a set, and the same two moves are seen.
    const next = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.attestedRestricted.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${next.proposalId}/accept`);
    expect((await resumeRow()).status).toBe("up_to_date");
    await client.patch(`/api/facts/${record.attestedRestricted.id}`, { disclosure: "private" });
    resume = await resumeRow();
    expect([resume.status, resume.newFactsSince, resume.withdrawnFactsSince]).toEqual(["stale", 0, 1]);
  });

  it("keeps a legacy version's count when its edit is restored", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime", factIds: [record.measuredPublic.id] },
          { text: "From six hours to ninety minutes", factIds: [record.measuredPublic.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    const v1 = (await resumeRow()).currentVersionId!;
    await createDb((env as unknown as Bindings).DATABASE_URL)
      .update(renderVersions)
      .set({ usableFactIds: null });

    await client.post(`/api/facts/${record.generatedPublic.id}/regrade`, { provenance: "attested" });
    const { content } = await client.json<{ content: RenderContent }>(
      `/api/renders/english_resume/versions/${v1}`,
    );
    const edited = await client.post("/api/renders/english_resume/versions", {
      basedOnVersionId: v1,
      content: { sections: content.sections.map((s) => ({ ...s, blocks: s.blocks.slice(0, 1) })) },
    });
    expect(edited.status).toBe(201);
    const v2 = (await resumeRow()).currentVersionId!;

    const next = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${next.proposalId}/accept`);
    const restored = await client.post(`/api/renders/english_resume/versions/${v2}/restore`);
    expect(restored.status).toBe(201);
    const resume = await resumeRow();
    expect([resume.status, resume.newFactsSince, resume.withdrawnFactsSince]).toEqual(["stale", 1, 0]);
  });

  it("downloads a .docx that is a zip with the Word MIME type", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([{ text: "Reduced nightly batch runtime to 90 minutes", factIds: [record.measuredPublic.id] }]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const response = await client.get("/api/renders/english_resume/download?format=docx");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(response.headers.get("content-disposition")).toMatch(/attachment; filename="Yosuke-Aoki-Resume-\d{4}-\d{2}-\d{2}\.docx"/);

    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(1000);
    // A zip local file header — "PK\x03\x04".
    expect([bytes[0], bytes[1], bytes[2], bytes[3]]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });

  /**
   * Issue #7: the `.docx` opened, was structurally sound, and carried the
   * subject's name nowhere — no contact block, and `docProps/core.xml` reading
   * the `docx` library's `Un-named`. The router gates the whole application on
   * collecting a name *because* every render needs one to put on it.
   *
   * Unlike the rest of the 2026-09-02 walk's findings this one is not a
   * property of rendered pixels, so it has an automated home. It is asserted on
   * the Markdown download, which is built from the same `identityLines` the
   * `.docx` is: a `.docx` is a zip, and unzipping one to read it back would be
   * testing the `docx` library rather than this decision.
   */
  it("puts the subject's name and contact on every download", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const markdown = await (await client.get("/api/renders/english_resume/download?format=md")).text();
    expect(markdown).toContain(PROFILE_FIXTURE.nameLatin);
    expect(markdown).toContain(PROFILE_FIXTURE.email);
  });

  /**
   * `docs/11` §2.3, second half, and the reason the identity block is composed
   * by the renderer from a narrow projection rather than written by the model:
   * `date_of_birth`, `phone`, `postal_code` and `address` are readable only by
   * the 履歴書 spec (`docs/04` §3.2). A header the model wrote would need the
   * profile in the prompt to write it.
   */
  it("keeps 履歴書-only PII out of the English résumé", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const markdown = await (await client.get("/api/renders/english_resume/download?format=md")).text();
    expect(markdown).not.toContain(PROFILE_FIXTURE.phone);
    expect(markdown).not.toContain(PROFILE_FIXTURE.address);
    expect(markdown).not.toContain(PROFILE_FIXTURE.postalCode);
    expect(markdown).not.toContain(PROFILE_FIXTURE.dateOfBirth);
  });

  /**
   * Issue #108: the résumé header carries the résumé's own fields, each only
   * when filled, and the résumé phone is never the 履歴書 one.
   */
  it("puts the résumé header fields on the English résumé, each only when filled", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    // The identity block: what comes before the first section, less the title.
    const header = async () =>
      (await (await client.get("/api/renders/english_resume/download?format=md")).text())
        .split("\n## ")[0]!
        .split("\n")
        .filter((line) => line !== "")
        .join("\n");

    // Nothing filled: the name and the email, as before.
    expect((await header()).split("\n")).toEqual(["# Yosuke Aoki", PROFILE_FIXTURE.email]);

    await client.put("/api/profile", {
      ...PROFILE_FIXTURE,
      resumeHeadline: "Backend Engineer",
      resumeCity: "Tokyo",
      resumeCountry: "Japan",
      resumePhone: "+81 90-0000-9999",
      resumeLinkedinUrl: "https://www.linkedin.com/in/yosuke-aoki-example/",
      resumeGithubUrl: "github.com/yosuke-example/",
      resumePortfolioUrl: "http://www.example.invalid/work/",
    });
    const filled = await header();
    expect(filled.split("\n")).toEqual([
      "# Yosuke Aoki",
      "Backend Engineer",
      `Tokyo, Japan · ${PROFILE_FIXTURE.email} · +81 90-0000-9999 · www.linkedin.com/in/yosuke-aoki-example/ · github.com/yosuke-example/ · www.example.invalid/work/`,
    ]);
    expect(filled).not.toContain(PROFILE_FIXTURE.phone);
    expect(filled).not.toContain(PROFILE_FIXTURE.address);
    expect(filled).not.toContain(PROFILE_FIXTURE.postalCode);

    // A city alone carries no stray comma.
    await client.put("/api/profile", { ...PROFILE_FIXTURE, resumeCity: "Osaka" });
    expect((await header()).split("\n")).toEqual(["# Yosuke Aoki", `Osaka · ${PROFILE_FIXTURE.email}`]);
  });

  it("sets the headline apart from the contact line in a first résumé's preview, under no title", async () => {
    const record = await seedRecord();
    await client.put("/api/profile", {
      ...PROFILE_FIXTURE,
      resumeHeadline: "Backend Engineer",
      resumeCity: "Tokyo",
      resumeCountry: "Japan",
      resumeGithubUrl: "github.com/yosuke-example/",
    });
    const first = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };

    const { preview } = await client.json<{
      preview: { page: { title?: string | null; name: string; headline?: string; contact: string[] } };
    }>(`/api/proposals/${first.proposalId}/diff`);
    expect(preview.page.title).toBeNull();
    expect(preview.page.name).toBe("Yosuke Aoki");
    expect(preview.page.headline).toBe("Backend Engineer");
    expect(preview.page.contact).toEqual([`Tokyo, Japan · ${PROFILE_FIXTURE.email} · github.com/yosuke-example/`]);
  });

  it("puts no résumé header field on any other render", async () => {
    const identity = {
      nameLatin: "Yosuke Aoki",
      nameKanji: "青木 陽介",
      email: PROFILE_FIXTURE.email,
      resume: {
        headline: "Backend Engineer",
        city: "Tokyo",
        country: null,
        phone: "+81 90-0000-9999",
        linkedinUrl: null,
        githubUrl: "https://github.com/yosuke-example",
        portfolioUrl: null,
      },
    };
    for (const kind of ["rirekisho", "shokumu_keirekisho", "career_story_en", "career_story_ja"] as const) {
      const lines = identityLines(kind, identity).join("\n");
      expect(lines).not.toContain("Backend Engineer");
      expect(lines).not.toContain("+81");
      expect(lines).not.toContain("github");
    }
  });

  it("emits no source document text in a render or its download", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const markdown = await (
      await client.get("/api/renders/english_resume/download?format=md")
    ).text();
    expect(markdown).not.toContain("Nightly batch runtime fell from");
    expect(markdown).not.toContain("acme_settlement_v2");
  });
});

describe("export", () => {
  it("carries every entity, provenance, disclosure and evidence pointer", async () => {
    const record = await seedRecord();
    const created = (await (
      await generate(resumeFrom([{ text: "A bullet", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const response = await client.get("/api/export");
    expect(response.headers.get("content-disposition")).toMatch(/attachment; filename="track-record-/);
    const body = (await response.json()) as Record<string, unknown[]> & {
      facts: { provenance: string; disclosure: string; quoteStart: number | null; quote: string | null }[];
    };

    for (const key of [
      "profile",
      "employers",
      "projects",
      "careerGapNotes",
      "facts",
      "sourceDocuments",
      "sourceDocumentVersions",
      "renders",
      "renderVersions",
      "renderProposals",
    ]) {
      expect(body[key], key).toBeDefined();
    }
    expect(body.facts.length).toBe(4);
    expect(body.facts.every((f) => f.provenance && f.disclosure)).toBe(true);
    expect(body.facts.some((f) => f.quoteStart !== null)).toBe(true);

    // The evidence pointer is part of what makes this a real backup rather than
    // a summary: a fact's quote and offsets restore alongside it. What the
    // export does NOT carry is the source document body — a source document
    // never renders, exports, or appears in any output.
    expect(body.facts.some((f) => typeof f.quote === "string" && f.quote.length > 0)).toBe(true);
    const versions = body.sourceDocumentVersions as Record<string, unknown>[];
    expect(versions).toHaveLength(1);
    expect(versions[0]).not.toHaveProperty("extractedText");
    expect(versions[0]).not.toHaveProperty("originalBytes");
    expect(JSON.stringify(body)).not.toContain("We replaced the row-by-row");
  });
});

/**
 * The second buildable render, and the first Japanese one. What is asserted
 * here is the path the flip opened — the register reaching the model, the
 * warning reaching the author, and the diff reading the proposal with Japanese
 * rules — not the prose itself, which is the model's to write.
 */
describe("the 履歴書 is generable, and is generated in Japanese", () => {
  it("includes the template identity cells in a first-version preview", async () => {
    const address = "東京都渋谷区神宮前0-0-0\n架空ビル404号室";
    await client.put("/api/profile", { ...PROFILE_FIXTURE, gender: "男", address });
    await seedRecord();
    const created = (await (
      await generateRirekisho(rirekishoFrom("架空商事で受発注データの移行を担当しました。", []))
    ).json()) as { proposalId: string };

    const { preview } = await client.json<{
      preview: { title: string; page: { name: string; contact: string[] } };
    }>(`/api/proposals/${created.proposalId}/diff`);
    expect(preview.title).toBe("履歴書");
    expect(preview.page.name).toBe("青木　陽介");
    expect(preview.page.contact).toContain("ふりがな あおき　ようすけ");
    expect(preview.page.contact).toContain("性別 男");
    expect(preview.page.contact).toContain(`現住所ふりがな ${PROFILE_FIXTURE.addressKana}`);
    expect(preview.page.contact).toContain(`〒${PROFILE_FIXTURE.postalCode} ${address}`);
    expect(preview.page.contact).toContain("連絡先 同上");
  });

  it("hands the model the 履歴書 register rather than the résumé's", async () => {
    await seedRecord();
    const response = await generateRirekisho(rirekishoFrom("架空商事で受発注データの移行を担当しました。", []));
    expect(response.status).toBe(202);

    const sent = model.generationInputs.at(-1)!.spec;
    expect(sent.kind).toBe("rirekisho");
    expect(sent.language).toBe("ja");
    expect(sent.register).toBe(RENDER_DEFINITIONS.rirekisho.register);
    // The 職歴 table reads ascending, and the payload is what decides it.
    expect(sent.register).not.toBe(RENDER_DEFINITIONS.english_resume.register);
  });

  it("says out loud that the 志望動機 half is not generated", async () => {
    await seedRecord();
    const response = await generateRirekisho(rirekishoFrom("架空商事で受発注データの移行を担当しました。", []));
    const body = (await response.json()) as { warnings: string[] };

    // A known gap rather than a silent one: the register refuses to invent a
    // company, and the author is told so rather than left to notice.
    expect(body.warnings).toContain(MOTIVATION_NOTICE);
  });

  it("repeats the notice on the proposal the author actually reviews", async () => {
    await seedRecord();
    const created = (await (
      await generateRirekisho(rirekishoFrom("架空商事で受発注データの移行を担当しました。", []))
    ).json()) as { proposalId: string };

    // The 202 is a response the author may never see; the review screen reads
    // this one, and it is where the decision is taken.
    const proposal = await client.json<{ warnings: string[] }>(`/api/proposals/${created.proposalId}`);
    expect(proposal.warnings).toContain(MOTIVATION_NOTICE);
  });

  it("carries no such notice on the English résumé", async () => {
    await seedRecord();
    const response = await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [] }]));
    const { proposalId, warnings } = (await response.json()) as {
      proposalId: string;
      warnings: string[];
    };
    expect(warnings).toEqual([]);
    expect((await client.json<{ warnings: string[] }>(`/api/proposals/${proposalId}`)).warnings).toEqual([]);
  });

  it("seeds 本人希望欄 from the author's own note", async () => {
    await seedRecord();
    await client.put("/api/profile", { ...PROFILE_FIXTURE, desiredRoleNote: "在宅勤務を希望します。" });
    await generateRirekisho(rirekishoFrom("架空商事で受発注データの移行を担当しました。", []));

    expect(model.generationInputs.at(-1)!.spec.desiredRoleNote).toBe("在宅勤務を希望します。");
  });

  it("diffs a Japanese proposal at phrase granularity, not as a whole rewritten cell", async () => {
    const record = await seedRecord();
    const first = (await (
      await generateRirekisho(
        rirekishoFrom("社内システムの移行を担当し、処理時間を40%短縮しました。", [record.measuredPublic.id]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${first.proposalId}/accept`);

    const second = (await (
      await generateRirekisho(
        rirekishoFrom("社内システムの移行を担当し、処理時間を55%短縮しました。", [record.measuredPublic.id]),
      )
    ).json()) as { proposalId: string };

    const diff = await client.json<{
      changes: { tokens: { op: string; text: string }[] }[];
    }>(`/api/proposals/${second.proposalId}/diff`);

    const change = diff.changes[0]!;
    // Under the English tokenizer the whole sentence is one token, and this
    // whole cell reads as removed and re-added.
    expect(change.tokens.some((t) => t.op === "equal" && t.text.includes("社内システム"))).toBe(true);
    expect(change.tokens.some((t) => t.op === "remove" && t.text.includes("40%"))).toBe(true);
    expect(change.tokens.some((t) => t.op === "add" && t.text.includes("55%"))).toBe(true);
  });
});

/**
 * The Japanese check (issue #117, review issue 5), at the route: a defect is
 * retried once and then refused, as an English document in Japanese is, and an
 * advisory reaches the footer of a proposal that is still offered. The rules
 * themselves are `tests/japanese.test.ts`.
 */
describe("a Japanese document is checked before it is offered", () => {
  const ONSHA = rirekishoFrom("御社の受発注データの移行を担当しました。", []);
  const ENGLISH = rirekishoFrom("架空商事で受発注データの移行を担当しました。", [], "I would like to work remotely.");
  const CLEAN = rirekishoFrom("架空商事で受発注データの移行を担当しました。", []);

  async function generateAttempts(...attempts: RenderContent[]) {
    model.generations = attempts;
    const response = await client.post("/api/renders/rirekisho/generate");
    expect(response.status).toBe(202);
    const { proposalId } = (await response.json()) as { proposalId: string };
    await settle();
    const proposal = await client.json<{ generationStatus: string; error: { message: string } | null; warnings: string[] }>(
      `/api/proposals/${proposalId}`,
    );
    return { proposalId, proposal };
  }

  it("retries a document that names a client not cleared to be named, then refuses it, in code (issue #177)", async () => {
    await seedRecord();
    await client.post("/api/projects", { name: "Ledger rebuild", clientNames: "架空重工\nKakuu Heavy" });
    const NAMING = rirekishoFrom("架空重工の基盤刷新を担当しました。", []);
    const LATIN = rirekishoFrom("KAKUU HEAVYの受発注データの移行を担当しました。", []);
    const { proposal } = await generateAttempts(NAMING, LATIN);
    expect(model.generationInputs).toHaveLength(2);
    expect(proposal.generationStatus).toBe("failed");
    expect(proposal.error!.message).toMatch(/named a client you have not cleared to be named, twice/);
    expect(proposal.error!.message).not.toContain("架空重工");
    // The prompt names them as never to be written.
    expect(model.generationInputs[0]!.spec.unnamedClients).toEqual(["架空重工", "Kakuu Heavy"]);
  });

  it("offers the clean retry, and lets a client cleared on its project be named", async () => {
    await seedRecord();
    const project = (await (await client.post("/api/projects", { name: "Ledger rebuild", clientNames: "架空重工" })).json()) as { id: string };
    const NAMING = rirekishoFrom("架空重工の基盤刷新を担当しました。", []);
    expect((await generateAttempts(NAMING, CLEAN)).proposal.generationStatus).toBe("ready");
    await client.patch(`/api/projects/${project.id}`, { clientIsNamed: true });
    await client.post(`/api/proposals/${(await client.json<{ items: { id: string }[] }>("/api/proposals?kind=rirekisho")).items[0]!.id}/dismiss`);
    expect((await generateAttempts(NAMING)).proposal.generationStatus).toBe("ready");
  });

  it("refuses before the model call when a project's own name names its client", async () => {
    await seedRecord();
    await client.post("/api/projects", { name: "Kakuu Heavy ledger rebuild", clientNames: "Kakuu Heavy" });
    const response = await client.post("/api/renders/english_resume/generate");
    expect(response.status).toBe(428);
    expect(((await response.json()) as { error: { message: string } }).error.message).toMatch(/A project name in your record names a client/);
    expect(model.generationInputs).toHaveLength(0);
  });

  it("retries 御社 once, and the clean document that follows is the proposal", async () => {
    await seedRecord();
    const { proposal } = await generateAttempts(ONSHA, CLEAN);
    expect(model.generationInputs).toHaveLength(2);
    expect(proposal.generationStatus).toBe("ready");
  });

  it("marks a twice-English document failed with a plain reason, and never offers it", async () => {
    await seedRecord();
    const { proposalId, proposal } = await generateAttempts(ENGLISH, ENGLISH);
    expect(model.generationInputs).toHaveLength(2);
    expect(proposal.generationStatus).toBe("failed");
    expect(proposal.error!.message).toMatch(/part of this Japanese document in English, twice, so it was not offered for review/);
    expect(proposal.error!.message).not.toContain("remotely");
    expect((await client.request(`/api/proposals/${proposalId}/diff`)).status).toBe(409);
  });

  it("names neither defect when the two attempts fail differently", async () => {
    await seedRecord();
    const { proposal } = await generateAttempts(ONSHA, ENGLISH);
    expect(proposal.generationStatus).toBe("failed");
    expect(proposal.error!.message).toMatch(/different errors/);
    expect(proposal.error!.message).not.toContain("twice");
  });

  it("offers a document with a register slip, and says so in the footer", async () => {
    await seedRecord();
    const { proposal } = await generateAttempts(rirekishoFrom("貴社の受発注データの移行を２件担当しました。", []));
    expect(model.generationInputs).toHaveLength(1);
    expect(proposal.generationStatus).toBe("ready");
    expect(proposal.warnings).toContain(MOTIVATION_NOTICE);
    expect(proposal.warnings).toEqual(
      expect.arrayContaining([expect.stringMatching(/^貴社 appears in 志望動機/), expect.stringMatching(/^Full-width digits in 志望動機/)]),
    );
  });

  describe("a 職務経歴書, checked as assembled", () => {
    const shokumuFrom = (...extra: { key: string; heading: string; text: string }[]): RenderContent => ({
      sections: [
        { key: "summary", heading: "経歴要約", text: "架空商事で受発注データの移行を担当しました。" },
        ...extra,
      ].map(({ key, heading, text }, i) => ({
        key,
        heading,
        blocks: [{ id: `blk_${i + 1}`, kind: "paragraph" as const, text, factIds: [] }],
      })),
    });

    async function generateShokumu(...attempts: RenderContent[]) {
      model.generations = attempts;
      const response = await client.post("/api/renders/shokumu_keirekisho/generate");
      expect(response.status).toBe(202);
      const { proposalId } = (await response.json()) as { proposalId: string };
      await settle();
      return client.json<{ generationStatus: string; error: { message: string } | null }>(`/api/proposals/${proposalId}`);
    }

    it("refuses a stored 保有資格 row that says 御社 before any model call, and names the row", async () => {
      await seedRecord();
      await client.post("/api/certifications", { ...CERTIFICATION_FIXTURE, nameJa: "御社認定資格" });
      const proposal = await generateShokumu(shokumuFrom());
      expect(model.generationInputs).toHaveLength(0);
      expect(proposal.generationStatus).toBe("failed");
      expect(proposal.error!.message).toMatch(/^Row 1 of 保有資格 comes from your record and contains 御社/);
      expect(proposal.error!.message).toMatch(/under Certifications on your record/);
      expect(proposal.error!.message).not.toMatch(/model wrote|generate again/);
    });

    it("does not refuse for a 保有資格 section the model wrote that the record's rows replace", async () => {
      await seedRecord();
      await client.post("/api/certifications", CERTIFICATION_FIXTURE);
      const proposal = await generateShokumu(
        shokumuFrom({ key: "certifications", heading: "保有資格", text: "御社で役立つ資格を取得しました。" }),
      );
      expect(model.generationInputs).toHaveLength(1);
      expect(proposal.generationStatus).toBe("ready");
    });
  });

  it("is not run on an English document", async () => {
    await seedRecord();
    const response = await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [] }]));
    const { proposalId } = (await response.json()) as { proposalId: string };
    expect(model.generationInputs).toHaveLength(1);
    expect((await client.json<{ warnings: string[] }>(`/api/proposals/${proposalId}`)).warnings).toEqual([]);
  });
});

/**
 * A hand edit (`docs/02` S16).
 *
 * The second writer of `render_versions`, and the first that no model touches.
 * What is asserted is that it APPENDS — the version an edit was made from stays
 * readable and downloadable afterwards — and that the four refusals hold, since
 * each of them exists to stop a silent loss rather than to be tidy.
 */
describe("a version is edited by hand", () => {
  interface Version {
    id: string;
    versionNo: number;
    origin: string;
    sourceVersionId: string | null;
    content: RenderContent;
  }

  async function acceptedResume(key: "projects" | "experience" = "projects") {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime from six hours to ninety minutes", factIds: [record.measuredPublic.id] },
          { text: "Introduced trunk-based development", factIds: [record.attestedRestricted.id] },
        ], key),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    return { record, version: await currentVersion() };
  }

  async function currentVersion(): Promise<Version> {
    const { items } = await client.json<{ items: { kind: string; currentVersionId: string }[] }>(
      "/api/renders",
    );
    const id = items.find((i) => i.kind === "english_resume")!.currentVersionId;
    return client.json<Version>(`/api/renders/english_resume/versions/${id}`);
  }

  const edit = (basedOnVersionId: string, content: unknown) =>
    client.post("/api/renders/english_resume/versions", { basedOnVersionId, content });

  /** The 履歴書 edit, in shape: one block comes off. */
  function without(content: RenderContent, index: number): RenderContent {
    return {
      sections: content.sections.map((s) => ({ ...s, blocks: s.blocks.filter((_, i) => i !== index) })),
    };
  }

  it("appends a version and leaves the one it was made from readable", async () => {
    const { version } = await acceptedResume();
    expect(version.versionNo).toBe(1);
    expect(version.origin).toBe("accepted");
    expect(version.sourceVersionId).toBeNull();

    const response = await edit(version.id, without(version.content, 1));
    expect(response.status).toBe(201);
    const body = (await response.json()) as { newVersionNo: number; origin: string; sourceVersionId: string };
    expect(body.newVersionNo).toBe(2);
    expect(body.origin).toBe("edited");
    expect(body.sourceVersionId).toBe(version.id);

    const now = await currentVersion();
    expect(now.content.sections[0]!.blocks).toHaveLength(1);

    // The point of the never-delete rule: what the edit removed is still there,
    // in the version it was removed from, and still assembles into a document.
    const v1 = await client.json<Version>(`/api/renders/english_resume/versions/${version.id}`);
    expect(v1.content.sections[0]!.blocks).toHaveLength(2);
    const download = await client.get(`/api/renders/english_resume/download?format=md&versionId=${version.id}`);
    expect(await download.text()).toContain("trunk-based development");
  });

  it("keeps the ids of the blocks it did not change and mints for the ones it adds", async () => {
    const { record, version } = await acceptedResume();
    const kept = version.content.sections[0]!.blocks[0]!;

    // The résumé edit, in shape: a bullet is transplanted in beside one that
    // stays. A client cannot mint an id, so the one it offers is discarded.
    const response = await edit(version.id, {
      sections: [
        {
          ...version.content.sections[0],
          blocks: [
            { ...kept, text: `${kept.text}, sustained` },
            { id: "blk_whatever", kind: "bullet", text: "Ran the migration in a single window", factIds: [record.measuredPublic.id] },
          ],
        },
      ],
    });
    expect(response.status).toBe(201);

    const blocks = (await currentVersion()).content.sections[0]!.blocks;
    expect(blocks[0]!.id).toBe(kept.id);
    expect(blocks[0]!.text).toBe(`${kept.text}, sustained`);
    expect(blocks[1]!.id).not.toBe("blk_whatever");
    expect(blocks[1]!.id).not.toBe(kept.id);
    // Above every id the previous version used, so it cannot land on the id of
    // a block the same edit deleted.
    expect(blocks[1]!.id).toBe("blk_3");
  });

  it("refuses an edit while a proposal is waiting", async () => {
    const { record, version } = await acceptedResume();
    await generate(resumeFrom([{ text: "A regenerated bullet", factIds: [record.measuredPublic.id] }]));

    const response = await edit(version.id, without(version.content, 1));
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { message: string; details: { proposalId: string } } };
    expect(body.error.message).toContain("proposal");
    expect(body.error.details.proposalId).toMatch(/^prp_/);

    // And the stored version is untouched by the refusal.
    expect((await currentVersion()).id).toBe(version.id);
  });

  it("allows an edit after a generation failed", async () => {
    const { version } = await acceptedResume();
    await generate(new ModelUnavailableError("The model service returned 529."));

    // A failed proposal can never be accepted, so it cannot discard the edit
    // afterwards — the one thing the refusal above exists to prevent.
    const response = await edit(version.id, without(version.content, 1));
    expect(response.status).toBe(201);
    expect((await currentVersion()).versionNo).toBe(2);
  });

  it("refuses an edit made against a version that is no longer current", async () => {
    const { version } = await acceptedResume();
    await edit(version.id, without(version.content, 1));

    const stale = await edit(version.id, without(version.content, 0));
    expect(stale.status).toBe(409);
    expect((await currentVersion()).versionNo).toBe(2);
  });

  it("refuses an edit that changes nothing", async () => {
    const { version } = await acceptedResume();
    const response = await edit(version.id, version.content);
    expect(response.status).toBe(409);
    expect((await currentVersion()).versionNo).toBe(1);
  });

  it("refuses an edit that empties the document", async () => {
    const { version } = await acceptedResume();
    const response = await edit(version.id, {
      sections: version.content.sections.map((s) => ({ ...s, blocks: [] })),
    });
    expect(response.status).toBe(422);
    expect((await currentVersion()).versionNo).toBe(1);
  });

  /**
   * Enforcement point 4. A hand-typed block is the one way into a render that
   * generation's two filters never see, so the citations it carries are held to
   * the same rule they are.
   */
  it("refuses a block citing a Private, Generated, unaccepted or unknown fact", async () => {
    const { record, version } = await acceptedResume();
    const block = version.content.sections[0]!.blocks[0]!;

    const cases: [string, string][] = [
      [record.measuredPrivate.id, "Private"],
      [record.generatedPublic.id, "Generated"],
      ["fct_nosuchfactatall", "not in your record"],
    ];
    for (const [factId, reason] of cases) {
      const response = await edit(version.id, {
        sections: [
          {
            ...version.content.sections[0],
            blocks: [{ ...block, text: "A hand-typed line", factIds: [factId] }],
          },
        ],
      });
      expect(response.status, reason).toBe(422);
      const body = (await response.json()) as { error: { message: string } };
      expect(body.error.message).toContain(factId);
      // Ids and reasons, never claim text.
      expect(body.error.message).not.toContain("settlement ledger");
    }
    expect((await currentVersion()).versionNo).toBe(1);
  });

  /**
   * The `201` carries advisory findings the refusals deliberately do not cover,
   * and Screen 6's saved state is the only place they are ever read. Asserted
   * here because a screen that states warnings is only as true as the field it
   * states them from.
   */
  it("returns attribution warnings on the version it accepted, rather than refusing", async () => {
    const { record, version } = await acceptedResume("experience");

    // A paragraph opens an employer group in the experience section, and the
    // bullet under it cites a fact filed to no employer at all.
    const response = await edit(version.id, {
      sections: [
        {
          ...version.content.sections[0],
          blocks: [
            { id: "blk_h", kind: "paragraph", text: `${EMPLOYER_FIXTURE.nameLatin} — Backend Engineer`, factIds: [] },
            { id: "blk_b", kind: "bullet", text: "A hand-typed line", factIds: [record.measuredPublic.id] },
          ],
        },
      ],
    });

    expect(response.status).toBe(201);
    const body = (await response.json()) as { newVersionNo: number; warnings: string[] };
    expect(body.newVersionNo).toBe(2);
    expect(body.warnings).toHaveLength(1);
    expect(body.warnings[0]).toContain(record.measuredPublic.id);
    expect(body.warnings[0]).toContain("filed to no employer");
    // Advisory, not a refusal: the version it warned about is the current one.
    expect((await currentVersion()).versionNo).toBe(2);
  });

  it("does not report a stale document as current because it was edited", async () => {
    const record = await seedRecord();
    // Held back so that accepting it AFTER the version makes the render stale
    // by exactly one fact. It is cited by nothing, so no edit below depends on
    // its status. Disclosed first: a Private fact makes no document stale.
    await client.patch(`/api/facts/${record.measuredPrivate.id}`, { disclosure: "restricted" });
    await client.post(`/api/facts/${record.measuredPrivate.id}/reject`);

    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime from six hours to ninety minutes", factIds: [record.measuredPublic.id] },
          { text: "Introduced trunk-based development", factIds: [record.attestedRestricted.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    await client.post(`/api/facts/${record.measuredPrivate.id}/accept`);

    const version = await currentVersion();
    const before = await client.json<{ items: RenderRow[] }>("/api/renders");
    expect(before.items.find((i) => i.kind === "english_resume")!.newFactsSince).toBe(1);

    await edit(version.id, without(version.content, 1));

    // An edit consumes no fact. Resetting the counter here would report a
    // document as current because the author fixed a sentence in it.
    const after = await client.json<{ items: RenderRow[] }>("/api/renders");
    const row = after.items.find((i) => i.kind === "english_resume")!;
    expect(row.currentVersionNo).toBe(2);
    expect(row.status).toBe("stale");
    expect(row.newFactsSince).toBe(1);
  });

  it("refuses two blocks claiming one id rather than guessing which is which", async () => {
    const { version } = await acceptedResume();
    const block = version.content.sections[0]!.blocks[0]!;
    const response = await edit(version.id, {
      sections: [
        { ...version.content.sections[0], blocks: [block, { ...block, text: "A second line" }] },
      ],
    });
    expect(response.status).toBe(422);
    expect((await currentVersion()).versionNo).toBe(1);
  });

  it("does not hand out a version belonging to another render kind", async () => {
    const { version } = await acceptedResume();
    const response = await client.get(`/api/renders/rirekisho/versions/${version.id}`);
    expect(response.status).toBe(404);
  });
});

/**
 * A draft edited by hand before it is accepted (`docs/06`, 2026-11-04). Fixing
 * one line of a fresh draft must not need a paid regeneration, and must not
 * cost the history what the model wrote: the draft is accepted as generated and
 * the edit lands on top of it, in one write.
 */
describe("a draft is edited by hand before it is accepted", () => {
  interface Version {
    id: string;
    versionNo: number;
    origin: string;
    sourceVersionId: string | null;
    content: RenderContent;
  }
  interface HistoryRow {
    id: string;
    versionNo: number;
    origin: string;
    sourceVersionNo: number | null;
    isCurrent: boolean;
  }

  const editDraft = (proposalId: string, content: unknown) =>
    client.post(`/api/proposals/${proposalId}/edit`, { content });

  async function draft() {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime from six hours to ninety minutes", factIds: [record.measuredPublic.id] },
          { text: "Introduced trunk-based development", factIds: [record.attestedRestricted.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    const content = await client.json<{ content: RenderContent; status: string }>(
      `/api/proposals/${created.proposalId}/content`,
    );
    return { record, proposalId: created.proposalId, content: content.content, status: content.status };
  }

  async function history() {
    return client.json<{ items: HistoryRow[]; currentVersionId: string | null }>(
      "/api/renders/english_resume/versions",
    );
  }

  /** The draft with its first block reworded, the rest as generated. */
  function reworded(content: RenderContent, text: string): RenderContent {
    return {
      sections: content.sections.map((s, si) => ({
        ...s,
        blocks: s.blocks.map((b, bi) => (si === 0 && bi === 0 ? { ...b, text } : b)),
      })),
    };
  }

  it("hands out a waiting draft as content, block ids included", async () => {
    const { content, status } = await draft();
    expect(status).toBe("pending");
    expect(content.sections[0]!.blocks.map((b) => b.id)).toEqual(["blk_1", "blk_2"]);
  });

  it("accepts the draft as generated and saves the edit on top, with no model call", async () => {
    const { proposalId, content } = await draft();
    const calls = () => model.generationInputs.length + model.shortenCalls.length + model.extractCalls.length;
    const before = calls();

    const response = await editDraft(proposalId, reworded(content, "Cut nightly batch runtime to ninety minutes"));
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      acceptedVersionNo: number;
      newVersionNo: number;
      origin: string;
      warnings: string[];
    };
    expect(body).toMatchObject({ acceptedVersionNo: 1, newVersionNo: 2, origin: "edited", warnings: [] });
    expect(calls()).toBe(before);

    // The history says what happened in the words it already has.
    const { items } = await history();
    expect(items.map((v) => [v.versionNo, v.origin, v.sourceVersionNo, v.isCurrent])).toEqual([
      [2, "edited", 1, true],
      [1, "accepted", null, false],
    ]);

    // What the model wrote stays readable beside what the author made of it.
    const v1 = await client.json<Version>(`/api/renders/english_resume/versions/${items[1]!.id}`);
    expect(v1.content.sections[0]!.blocks[0]!.text).toBe("Cut nightly batch runtime from six hours to ninety minutes");

    // The download is the edit.
    const download = await (await client.get("/api/renders/english_resume/download?format=md")).text();
    expect(download).toContain("Cut nightly batch runtime to ninety minutes");
    expect(download).not.toContain("from six hours");

    const proposal = await client.json<{ status: string }>(`/api/proposals/${proposalId}`);
    expect(proposal.status).toBe("accepted");
    const row = (await client.json<{ items: RenderRow[] }>("/api/renders")).items.find((i) => i.kind === "english_resume")!;
    expect(row.status).toBe("up_to_date");
    expect(row.currentVersionNo).toBe(2);
  });

  it("keeps the generated block ids, so the next proposal diffs against the same blocks", async () => {
    const { proposalId, content } = await draft();
    await editDraft(proposalId, reworded(content, "Cut nightly batch runtime to ninety minutes"));
    const { currentVersionId } = await history();
    const v2 = await client.json<Version>(`/api/renders/english_resume/versions/${currentVersionId}`);
    expect(v2.content.sections[0]!.blocks.map((b) => b.id)).toEqual(["blk_1", "blk_2"]);
  });

  it("refuses an edit that changes nothing, and accepts nothing", async () => {
    const { proposalId, content } = await draft();
    const response = await editDraft(proposalId, content);
    expect(response.status).toBe(409);
    expect((await client.json<{ status: string }>(`/api/proposals/${proposalId}`)).status).toBe("pending");
    expect((await history()).items).toHaveLength(0);
  });

  it("refuses an edit that empties the document", async () => {
    const { proposalId, content } = await draft();
    const response = await editDraft(proposalId, {
      sections: content.sections.map((s) => ({ ...s, blocks: [] })),
    });
    expect(response.status).toBe(422);
    expect((await history()).items).toHaveLength(0);
  });

  it("refuses a block citing a Private, Generated or unknown fact", async () => {
    const { record, proposalId, content } = await draft();
    for (const factId of [record.measuredPrivate.id, record.generatedPublic.id, "fct_nosuchfactatall"]) {
      const block = content.sections[0]!.blocks[0]!;
      const response = await editDraft(proposalId, {
        sections: [{ ...content.sections[0], blocks: [{ ...block, text: "A hand-typed line", factIds: [factId] }] }],
      });
      expect(response.status, factId).toBe(422);
      const body = (await response.json()) as { error: { message: string } };
      expect(body.error.message).toContain(factId);
      expect(body.error.message).not.toContain("settlement ledger");
    }
    expect((await history()).items).toHaveLength(0);
    expect((await client.json<{ status: string }>(`/api/proposals/${proposalId}`)).status).toBe("pending");
  });

  it("holds the English résumé to its bounds", async () => {
    const { proposalId, content } = await draft();
    const response = await editDraft(proposalId, reworded(content, `Cut ${"nightly batch runtime ".repeat(20)}`));
    expect(response.status).toBe(422);
    expect((await history()).items).toHaveLength(0);
  });

  it("refuses a decided proposal, as accept does", async () => {
    const { proposalId, content } = await draft();
    await client.post(`/api/proposals/${proposalId}/dismiss`);
    const response = await editDraft(proposalId, reworded(content, "Cut nightly batch runtime to ninety minutes"));
    expect(response.status).toBe(409);
    expect((await history()).items).toHaveLength(0);
  });

  it("lands on top of an existing version as the next two", async () => {
    const { record, proposalId } = await draft();
    await client.post(`/api/proposals/${proposalId}/accept`);
    const again = (await (
      await generate(resumeFrom([{ text: "Reduced nightly batch runtime by three quarters", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    const { content } = await client.json<{ content: RenderContent }>(`/api/proposals/${again.proposalId}/content`);

    const response = await editDraft(again.proposalId, reworded(content, "Reduced nightly batch runtime by 75%"));
    expect(response.status).toBe(201);
    const { items } = await history();
    expect(items.map((v) => [v.versionNo, v.origin, v.sourceVersionNo])).toEqual([
      [3, "edited", 2],
      [2, "accepted", null],
      [1, "accepted", null],
    ]);
  });
});

/**
 * Restore, the version list and the version diff (S14, `docs/06` 2026-09-12).
 *
 * The third writer of `render_versions`, and the one that can put a document
 * back into an era the record has moved on from. What is asserted is that it
 * APPENDS, that staleness MOVES with the content — the opposite of what an edit
 * does, deliberately — and that both refusals hold, since each exists to stop a
 * silent loss rather than to be tidy.
 */
describe("a version is restored", () => {
  interface Version {
    id: string;
    versionNo: number;
    origin: string;
    sourceVersionId: string | null;
    sourceVersionNo: number | null;
    acceptedAt: string;
    isCurrent: boolean;
    content: RenderContent;
  }

  const history = () =>
    client.json<{ currentVersionNo: number | null; items: Version[] }>(
      "/api/renders/english_resume/versions",
    );

  const version = (id: string) =>
    client.json<Version>(`/api/renders/english_resume/versions/${id}`);

  const restore = (id: string) =>
    client.post(`/api/renders/english_resume/versions/${id}/restore`);

  /** The new version as BOTH the list reports it and the content route does. */
  async function accept(content: RenderContent): Promise<Version> {
    const created = (await (await generate(content)).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    const listed = (await history()).items[0]!;
    return { ...listed, ...(await version(listed.id)) };
  }

  /**
   * Two versions, and one accepted fact that entered the record between them —
   * so v1 belongs to a two-fact era and v2 to a three-fact one, which is what
   * makes the staleness assertion below mean anything.
   */
  async function twoVersions() {
    const record = await seedRecord();
    // Held back so it can enter the record BETWEEN the two versions. It is
    // cited by neither, so no restore below depends on its status. Disclosed
    // first: a Private fact makes no document stale.
    await client.patch(`/api/facts/${record.measuredPrivate.id}`, { disclosure: "restricted" });
    await client.post(`/api/facts/${record.measuredPrivate.id}/reject`);

    const v1 = await accept(
      resumeFrom([
        { text: "Cut nightly batch runtime from six hours to ninety minutes", factIds: [record.measuredPublic.id] },
        { text: "Introduced trunk-based development", factIds: [record.attestedRestricted.id] },
      ]),
    );
    await client.post(`/api/facts/${record.measuredPrivate.id}/accept`);
    const v2 = await accept(
      resumeFrom([{ text: "Ran the migration in a single window", factIds: [record.measuredPublic.id] }]),
    );
    return { record, v1, v2 };
  }

  it("appends a version, leaves the one it replaced readable, and moves staleness back", async () => {
    const { v1, v2 } = await twoVersions();

    const before = await client.json<{ items: RenderRow[] }>("/api/renders");
    expect(before.items.find((i) => i.kind === "english_resume")!.status).toBe("up_to_date");

    const response = await restore(v1.id);
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      newVersionNo: number;
      origin: string;
      sourceVersionId: string;
      sourceVersionNo: number;
    };
    expect(body.newVersionNo).toBe(3);
    expect(body.origin).toBe("restored");
    expect(body.sourceVersionId).toBe(v1.id);
    expect(body.sourceVersionNo).toBe(1);

    // The content came back...
    const now = (await history()).items[0]!;
    expect(now.versionNo).toBe(3);
    expect((await version(now.id)).content).toEqual(v1.content);

    // ...and nothing was erased on the way: v2 is still readable and still
    // assembles into a document.
    expect((await version(v2.id)).content.sections[0]!.blocks).toHaveLength(1);
    const download = await client.get(
      `/api/renders/english_resume/download?format=md&versionId=${v2.id}`,
    );
    expect(download.status).toBe(200);
    expect(await download.text()).toContain("single window");

    // Staleness MOVED. The document's content is back in the two-fact era, so
    // the fact accepted after v1 is new again — the opposite of what an edit
    // does, and the honest reading of what a restore changed.
    const after = await client.json<{ items: RenderRow[] }>("/api/renders");
    const row = after.items.find((i) => i.kind === "english_resume")!;
    expect(row.currentVersionNo).toBe(3);
    expect(row.status).toBe("stale");
    expect(row.newFactsSince).toBe(1);
  });

  /**
   * The era travels with the content. A restore copies a version forward
   * unchanged, so the new row records the era of what it is carrying rather
   * than the day it was made — otherwise a restore of a restore would read its
   * own creation date as the content's age and report a document from the
   * two-fact era as current with the record (`docs/06`, 2026-09-12 second
   * entry).
   */
  it("restores staleness through a restore of a restore", async () => {
    const { v1, v2 } = await twoVersions();

    await restore(v1.id); // v3, carrying the two-fact era
    await restore(v2.id); // v4, carrying the three-fact one
    const backUpToDate = await client.json<{ items: RenderRow[] }>("/api/renders");
    expect(backUpToDate.items.find((i) => i.kind === "english_resume")!.status).toBe("up_to_date");

    const v3 = (await history()).items.find((i) => i.versionNo === 3)!;
    const response = await restore(v3.id); // v5, carrying v1's era through v3
    expect(response.status).toBe(201);

    const after = await client.json<{ items: RenderRow[] }>("/api/renders");
    const row = after.items.find((i) => i.kind === "english_resume")!;
    expect(row.currentVersionNo).toBe(5);
    expect(row.status).toBe("stale");
    expect(row.newFactsSince).toBe(1);
  });

  it("refuses a restore while a proposal is waiting", async () => {
    const { record, v1 } = await twoVersions();
    await generate(resumeFrom([{ text: "A regenerated bullet", factIds: [record.measuredPublic.id] }]));

    const response = await restore(v1.id);
    expect(response.status).toBe(409);
    const body = (await response.json()) as {
      error: { message: string; details: { proposalId: string } };
    };
    expect(body.error.message).toContain("proposal");
    expect(body.error.details.proposalId).toMatch(/^prp_/);
    expect((await history()).currentVersionNo).toBe(2);
  });

  it("allows a restore after a generation failed", async () => {
    const { v1 } = await twoVersions();
    await generate(new ModelUnavailableError("The model service returned 529."));

    const response = await restore(v1.id);
    expect(response.status).toBe(201);
    expect((await history()).currentVersionNo).toBe(3);
  });

  it("refuses restoring the version that is already current", async () => {
    const { v2 } = await twoVersions();
    const response = await restore(v2.id);
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { message: string } };
    expect(body.error.message).toContain("already the current version");
    // No identical version was appended to the history to say so.
    expect((await history()).items).toHaveLength(2);
  });

  /**
   * A version is a snapshot of what could be rendered in August, and a fact can
   * be set Private in September. The block sits at RENDER time, and the moment
   * the author chooses what the document is now is exactly render time.
   */
  it("refuses a restore whose target cites a fact that can no longer be rendered", async () => {
    const { record, v1 } = await twoVersions();
    await client.patch(`/api/facts/${record.measuredPublic.id}`, { disclosure: "private" });

    const response = await restore(v1.id);
    expect(response.status).toBe(422);
    const body = (await response.json()) as {
      error: { message: string; details: { facts: { factId: string; problem: string }[] } };
    };
    expect(body.error.message).toContain(record.measuredPublic.id);
    expect(body.error.details.facts).toEqual([
      { factId: record.measuredPublic.id, problem: "private" },
    ]);
    // Ids and reasons, never claim text.
    expect(body.error.message).not.toContain("nightly batch");
    expect((await history()).currentVersionNo).toBe(2);
  });

  it("does not restore a version belonging to another render kind", async () => {
    const { v1 } = await twoVersions();
    const response = await client.post(`/api/renders/rirekisho/versions/${v1.id}/restore`);
    expect(response.status).toBe(404);
  });

  it("reports how every version came to exist, and what each was made from", async () => {
    const { v1 } = await twoVersions();
    await restore(v1.id);

    const listed = await history();
    expect(listed.currentVersionNo).toBe(3);
    // Newest first.
    expect(listed.items.map((v) => v.versionNo)).toEqual([3, 2, 1]);
    expect(listed.items.map((v) => v.origin)).toEqual(["restored", "accepted", "accepted"]);
    // A history that shows the origin but not the parent says a restore
    // happened without saying to what.
    expect(listed.items[0]!.sourceVersionNo).toBe(1);
    expect(listed.items[1]!.sourceVersionNo).toBeNull();
    expect(listed.items.map((v) => v.isCurrent)).toEqual([true, false, false]);
  });

  it("answers with an empty history rather than a 404 before anything is generated", async () => {
    const listed = await history();
    expect(listed.currentVersionNo).toBeNull();
    expect(listed.items).toEqual([]);
  });

  it("compares two versions with the current one on the left", async () => {
    const { v1, v2 } = await twoVersions();

    const diff = await client.json<{
      additions: number;
      removals: number;
      changes: { tokens: { op: string; text: string }[]; rationale: { text: string } }[];
    }>(`/api/renders/english_resume/diff?from=${v2.id}&to=${v1.id}`);

    // `from` is the left column, so the diff reports what restoring v1 would
    // ADD rather than what it would undo.
    const added = diff.changes.flatMap((c) => c.tokens.filter((t) => t.op === "add").map((t) => t.text));
    expect(added.join(" ")).toContain("trunk-based");
    const removed = diff.changes.flatMap((c) => c.tokens.filter((t) => t.op === "remove").map((t) => t.text));
    expect(removed.join(" ")).toContain("single window");
    // Every change carries a rationale; one with none is a defect.
    expect(diff.changes.every((c) => c.rationale.text.length > 0)).toBe(true);
  });

  it("refuses a comparison that names only one version, and one of another kind", async () => {
    const { v1 } = await twoVersions();
    const incomplete = await client.get(`/api/renders/english_resume/diff?from=${v1.id}`);
    expect(incomplete.status).toBe(422);
    const wrongKind = await client.get(
      `/api/renders/rirekisho/diff?from=${v1.id}&to=${v1.id}`,
    );
    expect(wrongKind.status).toBe(404);
  });

  /**
   * The other half of the history. A dismissed proposal is retained and is not
   * a version, and it stays on the proposals route rather than being merged
   * into the versions payload.
   */
  it("lists a dismissed proposal separately from the versions", async () => {
    const { record } = await twoVersions();
    const created = (await (
      await generate(resumeFrom([{ text: "A bullet nobody wanted", factIds: [record.measuredPublic.id] }]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/dismiss`);

    const listed = await client.json<{
      items: { id: string; status: string; decidedAt: string | null }[];
    }>("/api/proposals?kind=english_resume");
    const dismissed = listed.items.find((p) => p.id === created.proposalId)!;
    expect(dismissed.status).toBe("dismissed");
    expect(dismissed.decidedAt).not.toBeNull();

    // It never became a version, and the versions payload does not pretend it
    // did.
    expect((await history()).items).toHaveLength(2);
  });
});

/**
 * Issue #17. A stored version is a snapshot of what could be rendered when it
 * was accepted, not a standing permission to keep rendering it. Download is
 * render time, and it is the LAST render time there is: whatever a version
 * stores, the file that leaves the tool today obeys today's record.
 */
describe("a fact withheld after acceptance stops the download", () => {
  interface Version {
    id: string;
    content: RenderContent;
  }

  async function acceptedResume() {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime from six hours to ninety minutes", factIds: [record.measuredPublic.id] },
          { text: "Introduced trunk-based development", factIds: [record.attestedRestricted.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    const { items } = await client.json<{ items: { id: string }[] }>(
      "/api/renders/english_resume/versions",
    );
    return { record, versionId: items[0]!.id };
  }

  it("refuses with 409 and names the fact, whether asked for by id or as the current version", async () => {
    const { record, versionId } = await acceptedResume();
    // It downloaded the day it was accepted.
    expect((await client.get("/api/renders/english_resume/download?format=md")).status).toBe(200);

    await client.patch(`/api/facts/${record.measuredPublic.id}`, { disclosure: "private" });

    for (const url of [
      "/api/renders/english_resume/download?format=md",
      `/api/renders/english_resume/download?format=md&versionId=${versionId}`,
      `/api/renders/english_resume/download?format=docx&versionId=${versionId}`,
    ]) {
      const response = await client.get(url);
      expect(response.status).toBe(409);
      const body = (await response.json()) as {
        error: { message: string; details: { facts: { factId: string; problem: string }[] } };
      };
      expect(body.error.message).toContain(record.measuredPublic.id);
      expect(body.error.details.facts).toEqual([
        { factId: record.measuredPublic.id, problem: "private" },
      ]);
      // Ids and reasons, never claim text.
      expect(body.error.message).not.toContain("nightly batch");
    }
  });

  /**
   * Why the refusal names the ids rather than stopping at "no". A refusal the
   * author cannot act on would leave a document they accepted permanently
   * inside the tool; the hand-edit route is the way out, and it produces a
   * version that downloads.
   */
  it("leaves the hand-edit route as the way out", async () => {
    const { record, versionId } = await acceptedResume();
    await client.patch(`/api/facts/${record.measuredPublic.id}`, { disclosure: "private" });

    const stored = await client.json<Version>(
      `/api/renders/english_resume/versions/${versionId}`,
    );
    const edited = await client.post("/api/renders/english_resume/versions", {
      basedOnVersionId: versionId,
      content: {
        sections: stored.content.sections.map((s) => ({
          ...s,
          blocks: s.blocks.filter((b) => !b.factIds.includes(record.measuredPublic.id)),
        })),
      },
    });
    expect(edited.status).toBe(201);

    const download = await client.get("/api/renders/english_resume/download?format=md");
    expect(download.status).toBe(200);
    const text = await download.text();
    expect(text).toContain("trunk-based development");
    expect(text).not.toContain("nightly batch");

    // The version that cited it is still stored and still refuses on its own.
    const old = await client.get(
      `/api/renders/english_resume/download?format=md&versionId=${versionId}`,
    );
    expect(old.status).toBe(409);
  });

  /**
   * The check sits before the 履歴書 branch, so the form path is held to it
   * too — a 履歴書 is filled rather than built, but its prose blocks cite facts
   * like any other.
   */
  it("holds the 履歴書 to the same rule", async () => {
    const record = await seedRecord();
    const created = (await (
      await generateRirekisho(
        rirekishoFrom("貴社の基盤刷新に携わりたいと考えております。", [record.measuredPublic.id]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    expect((await client.get("/api/renders/rirekisho/download?format=docx")).status).toBe(200);

    await client.patch(`/api/facts/${record.measuredPublic.id}`, { disclosure: "private" });
    const response = await client.get("/api/renders/rirekisho/download?format=docx");
    expect(response.status).toBe(409);
    const body = (await response.json()) as {
      error: { details: { facts: { factId: string; problem: string }[] } };
    };
    expect(body.error.details.facts).toEqual([
      { factId: record.measuredPublic.id, problem: "private" },
    ]);
  });
});

/**
 * Issue #106: a version is read in the app. The page is what its download
 * would hold today, from the same inputs and refused on the same facts, so a
 * screen never shows a document that would not leave the tool.
 */
describe("a version is read as its download would hold it", () => {
  interface Page {
    renderRef: string;
    title: string;
    language: string;
    tailored: boolean;
    document: { status: string; pendingProposalId: string | null };
    canGenerate: boolean;
    version: { id: string; versionNo: number; origin: string; isCurrent: boolean };
    page: {
      stamp: string | null;
      name: string;
      contact: string[];
      sections: { heading: string; blocks: { kind: string; text: string }[] }[];
      sheet?: Sheet;
    };
  }

  const texts = (page: Page) => page.page.sections.flatMap((section) => section.blocks.map((block) => block.text));

  async function acceptedResume() {
    const record = await seedRecord();
    const created = (await (
      await generate(
        resumeFrom([
          { text: "Cut nightly batch runtime from six hours to ninety minutes", factIds: [record.measuredPublic.id] },
          { text: "Introduced trunk-based development", factIds: [record.attestedRestricted.id] },
        ]),
      )
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    const { items } = await client.json<{ items: { id: string }[] }>("/api/renders/english_resume/versions");
    return { record, versionId: items[0]!.id };
  }

  it("serves the current version with the name, contact and text the download carries", async () => {
    const { versionId } = await acceptedResume();
    const view = await client.json<Page>("/api/renders/english_resume/page");

    expect(view.renderRef).toBe("english_resume");
    expect(view.language).toBe("en");
    expect(view.tailored).toBe(false);
    expect(view.version).toMatchObject({ id: versionId, versionNo: 1, origin: "accepted", isCurrent: true });
    expect(view.document.status).toBe("up_to_date");
    expect(view.canGenerate).toBe(true);
    expect(view.page.name).toBe(PROFILE_FIXTURE.nameLatin);
    expect(view.page.contact.join("\n")).toContain(PROFILE_FIXTURE.email);

    const markdown = await (await client.get("/api/renders/english_resume/download?format=md")).text();
    const prose = view.page.sections.flatMap((section) =>
      section.blocks.filter((block) => block.kind !== "row").map((block) => block.text),
    );
    expect(prose).toEqual(
      expect.arrayContaining(["Cut nightly batch runtime from six hours to ninety minutes", "Introduced trunk-based development"]),
    );
    // A job header is laid out per format (the Markdown form is pinned in resume-download.test.ts); its prose is not.
    for (const text of prose) expect(markdown).toContain(text);
    expect(texts(view)).toContain("Aozora Logistics K.K. · Tokyo · Apr 2022 – Sep 2024");
    expect(markdown).toContain("**Aozora Logistics K.K.** · Tokyo — Apr 2022 – Sep 2024");
    for (const section of view.page.sections) expect(markdown).toContain(section.heading);
  });

  /** The page and every download format, each refused with the job header's gaps named. */
  async function expectJobHeaderRefusal(jobHeaders: unknown[]) {
    for (const path of [
      "/api/renders/english_resume/page",
      "/api/renders/english_resume/download?format=md",
      "/api/renders/english_resume/download?format=docx",
      "/api/renders/english_resume/download?format=pdf",
    ]) {
      const response = await client.get(path);
      expect(response.status, path).toBe(409);
      const body = (await response.json()) as { error: { code: string; message: string; details: unknown } };
      expect(body.error.code, path).toBe("conflict");
      expect(body.error.message, path).toMatch(/^Every job on the English résumé is headed by its city and title\. /);
      expect(body.error.details, path).toEqual({ fields: ["employers"], jobHeaders });
    }
  }

  it("refuses the page and every download once a job's city is cleared after acceptance", async () => {
    await acceptedResume();
    const { items } = await client.json<{ items: { id: string }[] }>("/api/employers");
    expect((await client.patch(`/api/employers/${items[0]!.id}`, { city: null })).status).toBe(200);

    await expectJobHeaderRefusal([{ employerId: items[0]!.id, name: "Aozora Logistics K.K.", missing: ["city"] }]);

    // Filling the field lifts it; the version needs no regeneration.
    await client.patch(`/api/employers/${items[0]!.id}`, { city: "Tokyo" });
    expect((await client.get("/api/renders/english_resume/download")).status).toBe(200);
  });

  it("refuses a version accepted before the check, from a job migration 0027 left without a city and with no role", async () => {
    await acceptedResume();
    const { items } = await client.json<{ items: { id: string }[] }>("/api/employers");
    const employerId = items[0]!.id;
    // The record as it stood when such a version was accepted: 0027 added the
    // city column empty, and nothing then required a role.
    const db = createDb((env as unknown as Bindings).DATABASE_URL);
    await db.update(employers).set({ city: null }).where(eq(employers.id, employerId));
    await db.delete(roles).where(eq(roles.employerId, employerId));

    await expectJobHeaderRefusal([{ employerId, name: "Aozora Logistics K.K.", missing: ["city", "role"] }]);
  });

  it("serves an earlier version by id, and the current one without it", async () => {
    const { versionId } = await acceptedResume();
    const stored = await client.json<{ content: RenderContent }>(`/api/renders/english_resume/versions/${versionId}`);
    const edited = await client.post("/api/renders/english_resume/versions", {
      basedOnVersionId: versionId,
      content: { sections: stored.content.sections.map((s) => ({ ...s, blocks: s.blocks.slice(0, 1) })) },
    });
    expect(edited.status).toBe(201);

    const current = await client.json<Page>("/api/renders/english_resume/page");
    expect(current.version).toMatchObject({ versionNo: 2, origin: "edited", isCurrent: true });
    expect(texts(current)).not.toContain("Introduced trunk-based development");

    const earlier = await client.json<Page>(`/api/renders/english_resume/page?versionId=${versionId}`);
    expect(earlier.version).toMatchObject({ id: versionId, versionNo: 1, isCurrent: false });
    expect(texts(earlier)).toContain("Introduced trunk-based development");
  });

  it("refuses on a withheld fact exactly as the download does", async () => {
    const { record, versionId } = await acceptedResume();
    await client.patch(`/api/facts/${record.measuredPublic.id}`, { disclosure: "private" });

    for (const url of ["/api/renders/english_resume/page", `/api/renders/english_resume/page?versionId=${versionId}`]) {
      const response = await client.get(url);
      expect(response.status, url).toBe(409);
      const body = (await response.json()) as {
        error: { message: string; details: { facts: { factId: string; problem: string }[] } };
      };
      expect(body.error.details.facts).toEqual([{ factId: record.measuredPublic.id, problem: "private" }]);
      expect(body.error.message).not.toContain("nightly batch");
    }
  });

  it("is a 404 for a document never generated, and for a version of another document", async () => {
    const { versionId } = await acceptedResume();
    expect((await client.get("/api/renders/shokumu_keirekisho/page")).status).toBe(404);
    expect((await client.get(`/api/renders/shokumu_keirekisho/page?versionId=${versionId}`)).status).toBe(404);
    expect((await client.get("/api/renders/english_resume/page?versionId=rv_missing")).status).toBe(404);
  });

  it("reads a 履歴書 out with its tables filled from the record and today's date", async () => {
    const record = await seedRecord();
    await client.post("/api/educations", EDUCATION_FIXTURE);
    const created = (await (
      await generateRirekisho(rirekishoFrom("貴社の基盤刷新に携わりたいと考えております。", [record.measuredPublic.id]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    const view = await client.json<Page>("/api/renders/rirekisho/page");
    expect(view.language).toBe("ja");
    expect(view.page.stamp).toMatch(/^\d{4}年\d{1,2}月\d{1,2}日現在$/);
    const headings = view.page.sections.map((section) => section.heading);
    expect(headings).toContain("学歴");
    expect(headings).toContain("職歴");
    expect(texts(view)).toContain("貴社の基盤刷新に携わりたいと考えております。");

    // And the form as the file a download hands over lays it out.
    const download = await (await client.get("/api/renders/rirekisho/download?format=docx")).arrayBuffer();
    const printed = readSheet(download);
    const tables = printed.blocks.filter((block) => block.kind === "table");
    tables[3]!.rows[1]![0]!.factIds = [record.measuredPublic.id];
    tables[4]!.rows[1]![0]!.factIds = [];
    expect(view.page.sheet).toEqual(printed);
  });

  it("refuses the page and the download of an accepted 履歴書 once the profile holds a placeholder (issue #177)", async () => {
    const record = await seedRecord();
    const created = (await (
      await generateRirekisho(rirekishoFrom("貴社の基盤刷新に携わりたいと考えております。", [record.measuredPublic.id]))
    ).json()) as { proposalId: string };
    await client.post(`/api/proposals/${created.proposalId}/accept`);
    await client.put("/api/profile", { ...PROFILE_FIXTURE, phone: "090-0000-0000" });

    for (const path of ["/api/renders/rirekisho/page", "/api/renders/rirekisho/download?format=docx"]) {
      const response = await client.get(path);
      expect(response.status, path).toBe(409);
      const body = (await response.json()) as { error: { message: string; details: { fields: string[]; placeholder: boolean } } };
      expect(body.error.message).toBe("The 履歴書 would print a placeholder for your phone. Enter the real value in your profile first.");
      expect(body.error.details).toEqual({ fields: ["phone"], placeholder: true });
    }
    await client.put("/api/profile", PROFILE_FIXTURE);
    expect((await client.get("/api/renders/rirekisho/page")).status).toBe(200);
  });

  it("prints an explained gap as a ※ row on the page and in the download, and stops warning about it", async () => {
    const record = await seedRecord();
    await client.post("/api/educations", EDUCATION_FIXTURE);
    const created = (await (
      await generateRirekisho(rirekishoFrom("貴社の基盤刷新に携わりたいと考えております。", [record.measuredPublic.id]))
    ).json()) as { proposalId: string };
    const gap = "2017年4月〜2022年3月（60か月）";
    expect((await client.json<{ warnings: string[] }>(`/api/proposals/${created.proposalId}`)).warnings[0]).toContain(gap);
    await client.post(`/api/proposals/${created.proposalId}/accept`);

    await client.post("/api/gap-notes", { fromOn: "2017-04-01", toOn: "2022-03-01", text: "資格取得のため学習" });

    // Read from the record when the page is read, as the tables are: the
    // accepted version did not change, and the row is there.
    const note = "※2017年4月〜2022年3月　資格取得のため学習";
    const view = await client.json<Page>("/api/renders/rirekisho/page");
    expect(JSON.stringify(view.page.sheet)).toContain(note);
    const printed = readSheet(await (await client.get("/api/renders/rirekisho/download?format=docx")).arrayBuffer());
    expect(JSON.stringify(printed)).toContain(note);
    expect((await client.json<{ warnings: string[] }>(`/api/proposals/${created.proposalId}`)).warnings.join(" ")).not.toContain(gap);
  });

  /** "Show where each line comes from" (issue #110, S6). */
  describe("what stands behind each line", () => {
    interface Traced {
      page: { sections: { blocks: { kind: string; text: string; factIds?: string[] }[] }[] };
      evidence: FactEvidence[];
    }
    const blockOf = (view: Traced, text: string) =>
      view.page.sections.flatMap((section) => section.blocks).find((block) => block.text === text)!;

    it("names each line's facts, with a measured or attested fact's passage and the import it opens in", async () => {
      const { record } = await acceptedResume();
      const view = await client.json<Traced>("/api/renders/english_resume/page");

      expect(blockOf(view, "Cut nightly batch runtime from six hours to ninety minutes").factIds).toEqual([record.measuredPublic.id]);
      expect(blockOf(view, "Introduced trunk-based development").factIds).toEqual([record.attestedRestricted.id]);
      // A job header is the record's, not a claim's.
      expect(blockOf(view, "Aozora Logistics K.K. · Tokyo · Apr 2022 – Sep 2024").factIds ?? []).toEqual([]);

      const byId = new Map(view.evidence.map((fact) => [fact.id, fact]));
      expect([...byId.keys()].sort()).toEqual([record.measuredPublic.id, record.attestedRestricted.id].sort());
      expect(byId.get(record.measuredPublic.id)).toMatchObject({
        claim: record.measuredPublic.claim,
        provenance: "measured",
        quote: "Nightly batch runtime fell from 6 hours to 90 minutes.",
        source: { importId: record.importId, lineNumber: 1 },
      });
      expect(byId.get(record.attestedRestricted.id)).toMatchObject({
        provenance: "attested",
        quote: "The team adopted trunk-based development that quarter.",
        source: { importId: record.importId, lineNumber: 3 },
      });
      expect(byId.get(record.measuredPublic.id)!.source!.filename).toMatch(/\S/);
    });

    it("says a captured fact has no passage, and names its employer in the document's language", async () => {
      await seedRecord();
      const [employer] = (await client.json<{ items: { id: string }[] }>("/api/employers")).items;
      const saved = await client.post("/api/capture", {
        claims: [{ claim: "Mentored two new hires", month: "2023-05", employerId: employer!.id }],
      });
      expect(saved.status).toBe(201);
      const { items } = await client.json<{ items: Fact[] }>("/api/facts?status=accepted");
      const captured = items.find((fact) => fact.claim === "Mentored two new hires")!;

      const created = (await (
        await generate(resumeFrom([{ text: "Mentored two new hires", factIds: [captured.id] }]))
      ).json()) as { proposalId: string };
      await client.post(`/api/proposals/${created.proposalId}/accept`);
      const view = await client.json<Traced>("/api/renders/english_resume/page");

      expect(view.evidence).toEqual([
        {
          id: captured.id,
          claim: "Mentored two new hires",
          provenance: "attested",
          employer: EMPLOYER_FIXTURE.nameLatin,
          quote: null,
          source: null,
        },
      ]);
      // The same fact, read for a Japanese document, names the employer as a Japanese document does.
      const db = createDb((env as unknown as Bindings).DATABASE_URL);
      const [owner] = await db.select({ userId: facts.userId }).from(facts).where(eq(facts.id, captured.id));
      const [ja] = await factEvidence(db, owner!.userId, [captured.id], "ja");
      expect(ja!.employer).toBe(EMPLOYER_FIXTURE.nameJa);
    });

    it("looks up only the asking author's facts", async () => {
      const { record } = await acceptedResume();
      const other = await seedAllowedUser();
      const db = createDb((env as unknown as Bindings).DATABASE_URL);

      expect(await factEvidence(db, other.id, [record.measuredPublic.id], "en")).toEqual([]);
    });
  });
});

/**
 * The half of S11 the payload decides.
 *
 * `chapterPlan` is a pure function and is tested as one in
 * `tests/career-story.test.ts`. What cannot be tested there is whether the
 * record actually reaches it: `workOutsideEmployment` is a payload field that
 * no formatter prints, which is the shape of bug `tests/prompt.test.ts` exists
 * for, and a `false` that should have been `true` costs a chapter rather than
 * an error.
 */
describe("a career story is planned from the record before it is written", () => {
  const STORY: RenderContent = {
    sections: [
      { key: "opening", heading: "How it started", blocks: [{ id: "blk_1", kind: "paragraph", text: "An invented opening.", factIds: [] }] },
    ],
  };

  async function generateStory() {
    await seedRecord();
    model.generations = [STORY];
    const response = await client.post("/api/renders/career_story_en/generate");
    await settle();
    expect(response.status).toBe(202);
    return model.generationInputs.at(-1)!;
  }

  it("hands the model the story register and a chapter for every employer", async () => {
    const sent = await generateStory();
    expect(sent.spec.register).toBe(RENDER_DEFINITIONS.career_story_en.register);

    const keys = chaptersOf(sent.spec).map((c) => c.key);
    expect(keys[0]).toBe("opening");
    expect(keys.filter((k) => k.startsWith(EMPLOYER_CHAPTER_PREFIX))).toHaveLength(
      sent.spec.employers.length,
    );
    expect(keys.slice(-2)).toEqual(["anchors", "routing"]);
  });

  it("is given the 履歴書's gaps, with the author's explanation, and no other render is", async () => {
    // seedRecord's job starts 2022-04; a graduation in 2017-03 leaves five years.
    await client.post("/api/educations", EDUCATION_FIXTURE);
    await client.post("/api/gap-notes", { fromOn: "2017-04-01", toOn: "2022-03-01", text: "資格取得のため学習" });
    const sent = await generateStory();
    expect(sent.spec.careerGaps).toEqual([
      { from: "2017-04", to: "2022-03", months: 60, explanation: "資格取得のため学習" },
    ]);

    await generate(resumeFrom([{ text: "Reduced nightly batch runtime", factIds: [] }]));
    expect(model.generationInputs.at(-1)!.spec.careerGaps).toEqual([]);
  });

  it("says whether the record holds work outside employment, from the facts it is sending", async () => {
    const sent = await generateStory();
    expect(sent.spec.workOutsideEmployment).toBe(
      sent.facts.some((f) => f.employer === undefined) ||
        sent.spec.projects.some((p) => p.employerId === null),
    );
  });
});
