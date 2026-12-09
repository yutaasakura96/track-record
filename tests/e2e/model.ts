/**
 * The model, stubbed for the browser smoke test (`docs/11-testing-plan.md` §2.9).
 *
 * Stateless on purpose: `wrangler dev` may build a fresh isolate between the
 * import and the generation, so nothing here queues a response for a later call.
 * The answer is a function of what the call is given.
 *
 * The extraction quote is cut from the source text the call receives, not
 * restated, so the verbatim-quote rule (`src/pipeline/quote.ts`) is exercised
 * against the bytes the browser uploaded.
 */
import { ModelCreditsExhaustedError, ModelUnavailableError, type CaptureQuestion, type ModelSeam } from "~/model";
import { CLAIM, CLAIM_SENTENCE } from "./fixture";
import { CLAIM as DOCUMENT_VIEW_CLAIM, CLAIM_SENTENCE as DOCUMENT_VIEW_SENTENCE, RIREKISHO_MOTIVATION } from "./document-view-fixture";
import { READING_EN, READING_JA } from "../fixtures/postings";

export const e2eModel: ModelSeam = {
  async extractFacts(sourceText, ctx) {
    if (sourceText.includes("credit-import-fixture")) throw new ModelCreditsExhaustedError();
    if (sourceText.includes("credit-generation-fixture") || sourceText.includes("credit-explain-fixture")) {
      const candidate = {
        claim: sourceText.trim(), quote: sourceText.trim(), technologies: [],
        provenance: "measured" as const, confidential: sourceText.includes("credit-explain-fixture"),
        unsure: false, note: sourceText.includes("credit-explain-fixture") ? "Review the client name" : "",
      };
      ctx.onCandidate?.(candidate);
      return [candidate];
    }
    const fixture = sourceText.includes(CLAIM_SENTENCE)
      ? { claim: CLAIM, sentence: CLAIM_SENTENCE }
      : sourceText.includes(DOCUMENT_VIEW_SENTENCE)
        ? { claim: DOCUMENT_VIEW_CLAIM, sentence: DOCUMENT_VIEW_SENTENCE }
        : null;
    if (!fixture) return [];
    const candidate = {
      claim: fixture.claim,
      quote: fixture.sentence,
      technologies: ["PostgreSQL"],
      provenance: "measured" as const,
      confidential: false,
      unsure: false,
      note: "",
    };
    ctx.onCandidate?.(candidate);
    return [candidate];
  },

  async generateRender(facts, spec) {
    if (facts.some((fact) => fact.claim.includes("credit-generation-fixture"))) throw new ModelCreditsExhaustedError();
    if (spec.kind === "shokumu_keirekisho" && spec.desiredRoleNote?.startsWith("jp-check-shokumu-")) {
      const note = spec.desiredRoleNote;
      const skills = note === "jp-check-shokumu-e1"
        ? "Languages"
        : note === "jp-check-shokumu-connector"
          ? "React, TypeScript, and PostgreSQL"
          : note === "jp-check-shokumu-connector-prose"
            ? "React and design"
            : "プログラミング言語";
      // The employer's 業務内容 paragraph: E2 is a Japanese description with an English sentence after it.
      const described = note === "jp-check-shokumu-e2"
        ? "決済元帳の再構築を担当。 Replaced an update-in-place balance table with a double-entry, append-only ledger."
        : "決済元帳の再構築を担当。";
      const bullet = note === "jp-check-shokumu-advisory" ? `${"決済基盤を改善し、".repeat(14)}成果を確認しました。` : "決済基盤を改善";
      // Laid out per employer (`docs/specs/shokumu-template.md`); the spec creates one before these generations.
      const employer = spec.employers[0];
      return { sections: [
        { key: "skills", heading: "活かせるスキル・経験", blocks: [{ id: "blk_skills", kind: "row" as const, text: skills, factIds: [] }] },
        ...(employer
          ? [{ key: `employer:${employer.id}`, heading: employer.name, blocks: [
              { id: "blk_described", kind: "paragraph" as const, text: described, factIds: [] },
              { id: "blk_outcome", kind: "bullet" as const, text: bullet, factIds: facts.map((fact) => fact.id) },
            ] }]
          : []),
        ...(note === "jp-check-shokumu-model-certifications"
          ? [{ key: "certifications", heading: "保有資格", blocks: [{ id: "blk_cert", kind: "row" as const, text: "御社で役立つ資格を取得しました。", factIds: [] }] }]
          : []),
      ] };
    }
    // A 職務経歴書, main or tailored (`docs/06`, 2026-12-09): laid out per
    // employer, every block written from the facts, nothing drafted.
    if (spec.kind === "shokumu_keirekisho") {
      const cited = facts.map((fact) => fact.id);
      return { sections: [
        { key: "summary", heading: "経歴要約", blocks: [
          { id: "blk_summary", kind: "paragraph" as const, text: spec.jobDescription ? "決済基盤の運用改善に携わってきました。この職種で求められるバッチ処理の経験があります。" : "決済基盤の運用改善に携わってきました。", factIds: cited },
        ] },
        { key: "skills", heading: "活かせるスキル・経験", blocks: [
          { id: "blk_skill_row", kind: "row" as const, text: "バッチ処理", factIds: [] },
          { id: "blk_skill", kind: "paragraph" as const, text: "夜間バッチの設計と短縮。", factIds: cited },
        ] },
        ...spec.employers.map((employer, index) => ({
          key: `employer:${employer.id}`,
          heading: employer.name,
          blocks: [
            { id: `blk_scope_${index}`, kind: "paragraph" as const, text: "決済基盤のバックエンド開発を担当。", factIds: cited },
            { id: `blk_outcome_${index}`, kind: "bullet" as const, text: "決済基盤の夜間処理を改善", factIds: cited },
          ],
        })),
        { key: "self_pr", heading: "自己PR", blocks: [
          { id: "blk_self_pr", kind: "paragraph" as const, text: "数値で確かめられる改善を続けてきました。", factIds: cited },
        ] },
      ] };
    }
    if (spec.kind === "rirekisho" && spec.desiredRoleNote?.startsWith("jp-check-")) {
      const note = spec.desiredRoleNote;
      const text = note === "jp-check-onsha"
        ? "御社の業務改善に貢献します。"
        : note === "jp-check-english"
          ? "日本語の説明\nLanguages"
          : note === "jp-check-advisory"
            ? "貴社の業務を２件改善しました。"
            : "SaaS (Software as a Service) の導入支援とPostgreSQLの設計を担当しました。";
      return { sections: [
        { key: "motivation", heading: "志望の動機、特技、アピールポイントなど", blocks: [
          { id: "blk_motivation", kind: "paragraph" as const, text, factIds: [] },
        ] },
        { key: "kibou", heading: "本人希望記入欄", blocks: [] },
      ] };
    }
    // A tailored 履歴書 (`docs/06`, 2026-10-26): the 志望動機 drafted, the
    // アピールポイント from the facts, and a 本人希望欄 the server marks a draft.
    if (spec.kind === "rirekisho" && spec.jobDescription) {
      return { sections: [
        { key: "motivation", heading: "志望動機・特技・アピールポイントなど", blocks: [
          { id: "blk_reason", kind: "paragraph" as const, text: "貴社の架空の決済基盤に、運用改善の経験を活かせると考え志望しました。", factIds: facts.map((fact) => fact.id), drafted: true as const },
          { id: "blk_appeal", kind: "paragraph" as const, text: RIREKISHO_MOTIVATION, factIds: facts.map((fact) => fact.id) },
        ] },
        { key: "kibou", heading: "本人希望欄", blocks: [
          { id: "blk_kibou", kind: "paragraph" as const, text: "貴社規定に従います。", factIds: [] },
        ] },
      ] };
    }
    if (spec.kind === "rirekisho") {
      return { sections: [
        { key: "motivation", heading: "志望の動機、特技、アピールポイントなど", blocks: [
          { id: "blk_motivation", kind: "paragraph" as const, text: RIREKISHO_MOTIVATION, factIds: facts.map((fact) => fact.id) },
        ] },
        { key: "kibou", heading: "本人希望記入欄", blocks: [] },
      ] };
    }
    if (spec.kind === "english_resume") {
      return {
        sections: [
          {
            key: "summary",
            heading: "Summary",
            blocks: [{ id: "blk_summary", kind: "paragraph" as const, text: facts[0]?.claim ?? "Backend engineer improving reliable settlement systems.", factIds: facts.map((fact) => fact.id) }],
          },
          ...spec.employers.map((employer, index) => ({
            key: `employer:${employer.id}`,
            heading: employer.name,
            blocks: [{ id: `blk_employer_${index}`, kind: "bullet" as const, text: CLAIM, factIds: facts.map((fact) => fact.id) }],
          })),
          ...spec.projects.filter((project) => project.employerId === null).map((project, index) => ({
            key: `project:${project.id}`,
            heading: project.name,
            blocks: [{ id: `blk_project_${index}`, kind: "bullet" as const, text: "Built a route planner for invented delivery routes.", factIds: [] }],
          })),
        ],
      };
    }
    return {
      sections: [
        {
          key: "experience",
          heading: "Experience",
          blocks: facts.map((fact, index) => ({
            id: `blk_${index + 1}`,
            kind: "bullet" as const,
            text: fact.claim,
            factIds: [fact.id],
          })),
        },
      ],
    };
  },

  async gradeFacts(facts) {
    return new Map(
      facts.map((fact) => [fact.id, { provenance: "attested" as const, confidential: false, unsure: false, note: "" }]),
    );
  },

  async explainFlag(flag) {
    if (flag.claim.includes("credit-explain-fixture")) throw new ModelCreditsExhaustedError();
    return `It was flagged because: ${flag.reason}`;
  },

  /** The two fixture postings read cleanly; any other text states nothing. */
  async readPosting(jobDescription) {
    const read = [READING_EN, READING_JA].find((reading) => jobDescription.includes(reading.company));
    return read ?? { company: "", position: "", requirements: [] };
  },

  /**
   * One claim a sentence. An employer is matched when the sentence names it,
   * the month when it says `last month` or `先月`, and the answer fails
   * outright when the text says `unreadable`, which is how the browser reaches
   * the plain form.
   */
  async captureClaims(text, context) {
    if (text.includes("credit-pause-fixture")) throw new ModelCreditsExhaustedError();
    if (text.includes("unreadable")) throw new ModelUnavailableError("The stub was asked to fail.");
    const [year, month] = context.today.split("-").map(Number) as [number, number];
    const lastMonth = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
    return text
      .split(/(?<=[.!?。])\s*/)
      .map((sentence) => sentence.trim())
      .filter(Boolean)
      .map((claim) => {
        const employer = context.employers.find((e) => e.name.split(" / ").some((name) => claim.includes(name)));
        const when = /last month|先月/i.test(claim) ? lastMonth : null;
        const missing: CaptureQuestion[] = [
          ...(when ? [] : ["when" as const]),
          ...(employer ? [] : ["employer" as const]),
          ...(/\p{Nd}/u.test(claim) ? [] : ["proof" as const]),
        ];
        return { claim, month: when, employerId: employer?.id ?? null, projectId: null, technologies: [], missing };
      });
  },

  async shortenResumeLines() {
    return new Map();
  },
};
