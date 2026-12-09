/**
 * A tailored 職務経歴書, through the API (`docs/06`, 2026-12-09).
 *
 * What is pinned here: an application makes one of its own beside its tailored
 * résumé and 履歴書, and before Applied it is the application's one
 * 職務経歴書, held apart from the 履歴書's rule; it freezes on Applied like any
 * other; and it is written from the main 職務経歴書's facts, employers and
 * bullet budgets, with only the register and the posting added. Nothing in it
 * is a draft. Every entry here is INVENTED.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import { harness, settle, stubModel, type Client, type Harness, type SeededUser, type StubModel } from "./helpers/harness";
import { EDUCATION_FIXTURE, PROFILE_FIXTURE, postJob, seedAllowedUser, uploadForm } from "./helpers/seed";
import { applicationDocuments, renders } from "~/server/db/schema";
import { MAIN_RIREKISHO_HELD, MAIN_SHOKUMU_HELD } from "~/shared/application-documents";
import type { CandidateFact } from "~/model/types";
import type { RenderContent } from "~/shared/render-content";
import { buildGenerationPrompt } from "~/model/generate";

interface Document {
  ref: string;
  kind: string;
  tailored: boolean;
  title: string;
  currentVersionNo: number | null;
}
interface Detail {
  id: string;
  documents: Document[];
  choices: (Document & { onApplication: boolean; heldBy: string | null })[];
  sentCopies: { id: string; ref: string; title: string }[];
  replaced?: string[];
}
interface Proposal {
  id: string;
  title: string;
  warnings: string[];
  drafts: unknown[];
}

const POSTING = "Harrowgate Signals は潮位計テレメトリのバックエンドエンジニアを募集しています。Airflow の経験を歓迎します。";
const JOB = { company: "Harrowgate Signals", position: "バックエンドエンジニア", jobDescription: POSTING, requirements: ["Airflow でのバッチ設計"] };

const USABLE: CandidateFact = {
  claim: "Cut the nightly settlement run from 6 hours to 90 minutes",
  quote: "The nightly settlement run fell from 6 hours to 90 minutes.",
  technologies: ["Airflow"],
  provenance: "measured",
};

const DAY_ONE = new Date("2026-03-02T03:00:00.000Z");

let model: StubModel;
let app: Harness;
let user: SeededUser;
let client: Client;
let factId: string;
let employerId: string;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(DAY_ONE);
  model = stubModel();
  app = harness(model);
  user = await seedAllowedUser();
  client = app.as(user);
  await client.put("/api/profile", PROFILE_FIXTURE);
  employerId = await postJob(client);
  await client.post("/api/educations", EDUCATION_FIXTURE);
  model.extractions = [[USABLE]];
  await client.request("/api/imports", { method: "POST", body: uploadForm(`# Notes\n\n${USABLE.quote}\n`) });
  await settle();
  const { items } = await client.json<{ items: { id: string }[] }>("/api/facts");
  factId = items[0]!.id;
  await client.patch(`/api/facts/${factId}`, { employerId });
});

afterEach(() => {
  vi.useRealTimers();
});

/** A 職務経歴書 laid out from the record (`docs/specs/shokumu-template.md`): text only, keyed per employer. */
const shokumu = (summary = "物流システムのバックエンド開発に携わってきました。"): RenderContent => ({
  sections: [
    { key: "summary", heading: "経歴要約", blocks: [{ id: "blk_1", kind: "paragraph", text: summary, factIds: [factId] }] },
    {
      key: "skills",
      heading: "活かせるスキル・経験",
      blocks: [
        { id: "blk_2", kind: "row", text: "バッチ処理の改善", factIds: [] },
        { id: "blk_3", kind: "paragraph", text: "Airflowによる夜間バッチの設計と短縮。", factIds: [factId] },
      ],
    },
    {
      key: `employer:${employerId}`,
      heading: "株式会社アオゾラ物流",
      blocks: [
        { id: "blk_4", kind: "paragraph", text: "精算基盤のバックエンド開発を担当。", factIds: [factId] },
        { id: "blk_5", kind: "bullet", text: "夜間の精算処理を6時間から90分に短縮", factIds: [factId] },
      ],
    },
    { key: "self_pr", heading: "自己PR", blocks: [{ id: "blk_6", kind: "paragraph", text: "数値で確かめられる改善を続けてきました。", factIds: [factId] }] },
  ],
});

const add = async () => (await (await client.post("/api/applications", JOB)).json()) as Detail;
const read = (id: string) => client.json<Detail>(`/api/applications/${id}`);
const tailor = (id: string, kind = "shokumu_keirekisho") => client.post(`/api/applications/${id}/tailored/${kind}`);
const choose = (id: string, documents: string[]) => client.put(`/api/applications/${id}/documents`, { documents });
const own = (detail: Detail, kind = "shokumu_keirekisho") => detail.documents.find((document) => document.tailored && document.kind === kind)!;
const message = async (response: Response) => ((await response.json()) as { error: { message: string } }).error.message;

async function generate(ref: string, body: RenderContent = shokumu()) {
  model.generations = [body];
  const response = await client.post(`/api/renders/${ref}/generate`);
  await settle();
  const { proposalId } = (await response.json()) as { proposalId: string };
  return { proposalId, proposal: await client.json<Proposal>(`/api/proposals/${proposalId}`) };
}

async function accept(ref: string, body: RenderContent = shokumu()) {
  const { proposalId } = await generate(ref, body);
  expect((await client.post(`/api/proposals/${proposalId}/accept`)).status).toBe(200);
}

describe("making a tailored 職務経歴書 from an application", () => {
  it("is stored from the job description and put on the application, beside a tailored résumé and 履歴書", async () => {
    const made = await add();
    expect((await tailor(made.id, "english_resume")).status).toBe(201);
    expect((await tailor(made.id, "rirekisho")).status).toBe(201);

    const response = await tailor(made.id);
    expect(response.status).toBe(201);
    const body = (await response.json()) as Detail;
    expect(body.replaced).toEqual([]);
    expect(body.documents.map((document) => [document.kind, document.title, document.tailored])).toEqual([
      ["english_resume", "Tailored résumé for Harrowgate Signals", true],
      ["rirekisho", "Tailored 履歴書 for Harrowgate Signals", true],
      ["shokumu_keirekisho", "Tailored 職務経歴書 for Harrowgate Signals", true],
    ]);
    const [row] = await app.db
      .select()
      .from(renders)
      .where(and(eq(renders.userId, user.id), eq(renders.id, own(body).ref)));
    expect(row).toMatchObject({ kind: "shokumu_keirekisho", jobDescription: POSTING, applicationId: made.id });
  });

  it("is the one an application has: asked again it is the same, put back if it was taken off", async () => {
    const made = await add();
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;

    const again = await tailor(made.id);
    expect(again.status).toBe(200);
    expect(own((await again.json()) as Detail).ref).toBe(ref);

    await client.delete(`/api/applications/${made.id}/documents/${ref}`);
    expect((await read(made.id)).documents).toEqual([]);
    expect(own((await (await tailor(made.id)).json()) as Detail).ref).toBe(ref);
  });

  it("is generated and accepted with nothing to confirm, and titled for its application", async () => {
    const made = await add();
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;
    const { proposalId, proposal } = await generate(ref);
    expect(proposal.title).toBe("Tailored 職務経歴書 for Harrowgate Signals");
    expect(proposal.drafts).toEqual([]);
    expect((await client.post(`/api/proposals/${proposalId}/accept`)).status).toBe(200);
    expect(own(await read(made.id)).currentVersionNo).toBe(1);
  });
});

describe("one 職務経歴書 an application, until Applied", () => {
  it("takes the main 職務経歴書 off when the tailored one goes on, and says so", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    await choose(made.id, ["shokumu_keirekisho"]);

    const body = (await (await tailor(made.id)).json()) as Detail;
    expect(body.replaced).toEqual(["職務経歴書"]);
    expect(body.documents.map((document) => document.title)).toEqual(["Tailored 職務経歴書 for Harrowgate Signals"]);
    const main = body.choices.find((choice) => choice.ref === "shokumu_keirekisho")!;
    expect(main).toMatchObject({ onApplication: false, heldBy: MAIN_SHOKUMU_HELD, currentVersionNo: 1 });
  });

  it("refuses the main 職務経歴書 while the tailored one is on, and takes it once that one is off", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;

    const refused = await choose(made.id, ["shokumu_keirekisho"]);
    expect(refused.status).toBe(409);
    expect(await message(refused)).toBe(MAIN_SHOKUMU_HELD);

    await client.delete(`/api/applications/${made.id}/documents/${ref}`);
    expect((await choose(made.id, ["shokumu_keirekisho"])).status).toBe(200);
    expect((await read(made.id)).choices.find((choice) => choice.ref === "shokumu_keirekisho")!.heldBy).toBeNull();
  });

  it("is held apart from the 履歴書: one kind's tailored document holds back only its own main one", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    await tailor(made.id, "rirekisho");

    // The tailored 履歴書 holds back the main 履歴書, never the main 職務経歴書.
    const detail = await read(made.id);
    expect(detail.choices.find((choice) => choice.ref === "rirekisho")!.heldBy).toBe(MAIN_RIREKISHO_HELD);
    expect(detail.choices.find((choice) => choice.ref === "shokumu_keirekisho")!.heldBy).toBeNull();
    expect((await choose(made.id, ["shokumu_keirekisho"])).status).toBe(200);

    // And the other way round: a tailored 職務経歴書 takes off only the main 職務経歴書.
    const body = (await (await tailor(made.id)).json()) as Detail;
    expect(body.replaced).toEqual(["職務経歴書"]);
    expect(body.documents.map((document) => document.kind)).toEqual(["rirekisho", "shokumu_keirekisho"]);
  });

  it("is held by the trigger too: a main 職務経歴書 written straight beside the tailored one is refused", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    await tailor(made.id);
    const [main] = await app.db
      .select({ id: renders.id })
      .from(renders)
      .where(and(eq(renders.userId, user.id), eq(renders.kind, "shokumu_keirekisho"), isNull(renders.jobDescription)));
    await expect(
      app.db.insert(applicationDocuments).values({ id: "apd_test_main", userId: user.id, applicationId: made.id, renderId: main!.id }),
    ).rejects.toMatchObject({ cause: expect.objectContaining({ constraint: "application_one_shokumu" }) });
  });

  it("keeps one 職務経歴書 when choosing main and tailored in concurrent requests", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    const [main, tailored] = await Promise.all([choose(made.id, ["shokumu_keirekisho"]), tailor(made.id)]);
    expect(tailored.status).toBe(201);
    expect([200, 409]).toContain(main.status);
    if (main.status === 409) expect(await message(main)).toBe(MAIN_SHOKUMU_HELD);
    const selected = (await read(made.id)).documents.filter((document) => document.kind === "shokumu_keirekisho");
    expect(selected).toHaveLength(1);
    expect(selected[0]!.tailored).toBe(true);
  });

  it("freezes on leaving Not applied, and from Applied onward records either as sent", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;
    await accept(ref);

    expect((await client.post(`/api/applications/${made.id}/steps`, { status: "applied" })).status).toBe(200);
    const applied = await read(made.id);
    expect(applied.sentCopies.map((copy) => [copy.ref, copy.title])).toEqual([[ref, "Tailored 職務経歴書 for Harrowgate Signals"]]);

    expect(applied.choices.find((choice) => choice.ref === "shokumu_keirekisho")!.heldBy).toBeNull();
    const recorded = await client.post(`/api/applications/${made.id}/sent-copies`, { documents: ["shokumu_keirekisho", ref] });
    expect(recorded.status).toBe(201);
    expect(((await recorded.json()) as Detail).sentCopies).toHaveLength(3);

    // The file is named as the main 職務経歴書's is: no company.
    const file = await client.get(`/api/applications/${made.id}/sent-copies/${applied.sentCopies[0]!.id}/download`);
    expect(file.status).toBe(200);
    const disposition = decodeURIComponent(file.headers.get("content-disposition") ?? "");
    expect(disposition).toMatch(/職務経歴書_[^_]+_\d{8}\./);
    expect(disposition).not.toContain("Harrowgate");
  }, 60_000);

  it("refuses a return to Not applied with two 職務経歴書 attached, naming the 職務経歴書", async () => {
    await accept("shokumu_keirekisho");
    const made = await add();
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;
    await accept(ref);
    expect((await client.post(`/api/applications/${made.id}/steps`, { status: "applied" })).status).toBe(200);
    expect((await client.post(`/api/applications/${made.id}/sent-copies`, { documents: ["shokumu_keirekisho"] })).status).toBe(201);

    const step = await client.post(`/api/applications/${made.id}/steps`, { status: "not_applied" });
    expect(step.status).toBe(409);
    expect(await message(step)).toBe("Take one 職務経歴書 off this application before moving it back to Not applied.");
    expect((await client.json<{ step: string }>(`/api/applications/${made.id}`)).step).toBe("applied");
  }, 60_000);
});

describe("what a tailored 職務経歴書 is written from", () => {
  it("is the main 職務経歴書's facts, employers and bullet budgets, with its register and the posting added", async () => {
    await accept("shokumu_keirekisho");
    const main = model.generationInputs.at(-1)!;
    const made = await add();
    await client.patch(`/api/applications/${made.id}`, { motivationNote: "潮位の観測に関わりたいからです。" });
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;
    await accept(ref);
    const tailored = model.generationInputs.at(-1)!;

    expect(tailored.facts).toEqual(main.facts);
    const { register, jobDescription, application, ...rest } = tailored.spec;
    const { register: mainRegister, jobDescription: none, ...mainRest } = main.spec;
    expect({ ...rest, application: undefined }).toEqual({ ...mainRest, application: undefined });
    expect(none).toBeNull();
    expect(jobDescription).toBe(POSTING);
    expect(application).toMatchObject({ company: JOB.company, position: JOB.position, requirements: JOB.requirements });
    // The budget is the main document's: tailoring chooses within it.
    expect(rest.employers.map((e) => e.bullets)).toEqual(mainRest.employers.map((e) => e.bullets));
    expect(rest.employers[0]!.bullets).toBeDefined();

    // Every rule of the main register, and the part a job changes.
    expect(register.startsWith(mainRegister)).toBe(true);
    const mainPrompt = buildGenerationPrompt(main.spec);
    const tailoredPrompt = buildGenerationPrompt(tailored.spec);
    expect(mainPrompt).not.toContain("<job_description>");
    expect(tailoredPrompt).toContain("This 職務経歴書 is sent with an application for one job.");
    expect(tailoredPrompt).toContain("Every employer in the Employers list keeps its section");
    expect(tailoredPrompt).toContain("Do not claim a skill, a technology, a number or an experience because the job asks for it.");
    expect(tailoredPrompt).toContain("still write neither 貴社 nor 御社");
    expect(tailoredPrompt).toMatch(/bullet budget \d–\d/);
    expect(tailoredPrompt).toContain(`<job_description>\n${POSTING}\n</job_description>`);
    expect(tailoredPrompt).toContain(`The position, as the author confirmed the posting names it: ${JOB.position}`);
    expect(tailoredPrompt).toContain(`- ${JOB.requirements[0]}`);
    // Not the résumé's block, which speaks of bullets in English terms, and not the 履歴書's notes.
    expect(tailoredPrompt).not.toContain("This document is tailored to one job.");
    expect(tailoredPrompt).not.toContain("潮位の観測に関わりたい");
    // The company is named only where the posting itself names it.
    expect(tailoredPrompt.replace(POSTING, "").includes(JOB.company)).toBe(false);
  }, 60_000);

  it("says so when the company's name is written into it, without quoting it", async () => {
    const made = await add();
    const ref = own((await (await tailor(made.id)).json()) as Detail).ref;
    const { proposal } = await generate(ref, shokumu("Harrowgate Signals の潮位計基盤に活かせる経験があります。"));
    expect(proposal.warnings).toContain(
      "The company's name appears in 経歴要約. A 職務経歴書 names no company it is sent to; check the wording before accepting.",
    );
    // The main 職務経歴書 knows no company, and says nothing of one.
    const main = await generate("shokumu_keirekisho", shokumu("Harrowgate Signals の潮位計基盤に活かせる経験があります。"));
    expect(main.proposal.warnings.some((warning) => warning.startsWith("The company's name"))).toBe(false);
  });
});
