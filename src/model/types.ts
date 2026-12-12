/**
 * THE SEAM. Seven functions, and nothing else: read a passage into facts, write
 * a document from facts, grade facts extracted before grading existed,
 * explain one flag (`docs/06`, 2026-10-08), read a pasted job posting
 * (`docs/06`, 2026-10-11), split a typed sentence or two into claims
 * (`docs/06`, 2026-10-16), and rewrite an English résumé's over-long lines
 * (`docs/06`, 2026-11-04).
 *
 * Nothing outside `src/model/` imports an SDK or knows a provider name
 * (`docs/03-technical-design.md` §4). Swapping providers is a configuration
 * value plus one adapter file.
 */
import type { RenderContent, RenderKind } from "~/shared/render-content";

/**
 * A candidate as the model returns it — before quote anchoring, before the
 * scrub, before deduplication. It is not a fact yet and has no id.
 */
export interface CandidateFact {
  /** Stored plainly. Impact framing is applied at render time, never here. */
  claim: string;
  /** The VERBATIM span from the source that supports the claim. */
  quote: string;
  technologies: string[];
  /**
   * The importer's grade (issue #57). Judged against the quote alone, and it is
   * the grade the fact is accepted with. Absent means the provider returned
   * none: the fact is then kept Generated and flagged, never dropped.
   */
  provenance?: FactGrade["provenance"];
  /** Names a client, a person or an internal system. Stored Private, and flagged. */
  confidential?: boolean;
  /** The importer is not confident in the claim or its grade. Kept, and flagged. */
  unsure?: boolean;
  /** Why it is confidential or unsure, in one plain sentence. Empty when neither. */
  note?: string;
}

/** What the importer decides about one fact. The author can change every part of it. */
export interface FactGrade {
  provenance: "measured" | "attested" | "generated";
  confidential: boolean;
  unsure: boolean;
  note: string;
}

/** A fact as grading is given it: the claim, and the passage it was read from. */
export interface GradableFact {
  id: string;
  claim: string;
  /** `null` on a fact with no passage behind it, which cannot be Measured. */
  quote: string | null;
}

/** What `Explain this` is asked about: one flag, and the fact it is on. */
export interface FlagToExplain {
  kind: "confidential" | "number" | "unsure" | "repeat";
  /** The short reason the flag already shows. */
  reason: string;
  claim: string;
  quote: string | null;
  provenance: FactGrade["provenance"];
  disclosure: "public" | "restricted" | "private";
}

/**
 * What one model call cost, in tokens. The four fields are the provider's own
 * `usage` accounting and nothing else — no prices, no derived totals. Money is
 * a function of these numbers, a model id and a rate card, and rate cards
 * change; the durable thing to record is the count.
 *
 * These are counts, never content, so they are safe to log and safe to store.
 */
export interface ModelUsage {
  /** Uncached input. Billed at full rate. */
  inputTokens: number;
  outputTokens: number;
  /** Input written to the cache on this call (~1.25×). */
  cacheCreationInputTokens: number;
  /**
   * Input served FROM the cache (~0.1×). This is the number that says whether
   * the 1-hour breakpoint in `providers/anthropic.ts` is actually paying off.
   * Zero across a multi-chunk import means something is invalidating the
   * prefix.
   */
  cacheReadInputTokens: number;
}

export interface ExtractionContext {
  /**
   * Is a human waiting on this call?
   *
   * M1 has exactly one setting for it — interactive import — and no batch path
   * is built (`docs/06`, 2026-08-29). The obligation now is only that the
   * signature can express "nobody is watching" without a rewrite, because bulk
   * re-extraction after a parser upgrade is a recurring cost that Message
   * Batches halve permanently.
   */
  waiting: "interactive" | "batch";
  /**
   * Called as each candidate arrives, so review cards appear incrementally
   * rather than after one long silence. Interactive calls stream; batch calls
   * do not, and leave this unset.
   */
  onCandidate?: (candidate: CandidateFact) => void;
  /**
   * Called once, after the call completes, with what it cost. Not called when
   * the call throws — a failed call's usage is not recoverable from the SDK's
   * error, and inventing a zero row would understate the bill.
   */
  onUsage?: (usage: ModelUsage) => void;
  signal?: AbortSignal;
}

/** What generation is given. Never a source document, and never a Private fact. */
export interface RenderFact {
  id: string;
  claim: string;
  provenance: "measured" | "attested" | "generated";
  disclosure: "public" | "restricted";
  technologies: string[];
  /**
   * The employer this fact is filed under, by id as well as by name. The id is
   * what ties it to the matching entry in `RenderSpec.employers`, so grouping
   * is a join rather than a name match on prose.
   */
  employer?: {
    id: string;
    name: string;
    startedOn: string;
    endedOn: string | null;
    industry?: string | null;
  };
  project?: { name: string; summary?: string | null };
}

export interface RenderSpec {
  kind: RenderKind;
  language: "en" | "ja";
  /** The name the document is headed with. Every render needs one. */
  subjectName: string;
  /** Register instruction. The same fact renders two ways; that is a prompt difference. */
  register: string;
  /**
   * The employer sections a render is built from, and the ONLY source of their
   * names, order and dates. Before this list was populated the model inferred
   * all three from claim prose, which held only while every claim happened to
   * name its employer (`docs/06`, 2026-09-04).
   */
  employers: {
    id: string;
    name: string;
    industry: string | null;
    startedOn: string;
    endedOn: string | null;
    businessDescription: string | null;
    /** 事業内容 as the 職務経歴書 prints it (issue #177). Set on the Japanese renders; absent elsewhere. */
    businessLineJa?: string | null;
    /** Clients the author has cleared documents to name (issue #177). Absent is none. */
    namedClients?: string[];
    /** 雇用形態. Printed beside the employer in every prompt; the 職務経歴書 writes it (issue #117). */
    employmentType: "full_time" | "contract" | "dispatch" | "part_time" | "independent";
    /**
     * 資本金, in yen, and 従業員数. Conventional required fields of a 職務経歴書
     * with no English-résumé equivalent (`docs/06`, 2026-08-12), which is why
     * they are on the employer row rather than being facts. Null is ordinary
     * and prints nothing: a private company does not always publish either, and
     * a figure invented to fill the line is worse than an absent line.
     */
    capitalYen: number | null;
    headcount: number | null;
    /** Titles held there, most recent first. A promotion is a second role. */
    roles: { title: string; startedOn: string; endedOn: string | null }[];
    /** Where the job was, in English. Printed in the résumé's job header, never sent to be written. */
    city: string | null;
    /**
     * How many bullets the English résumé (issue #107) or the 職務経歴書
     * (`docs/specs/shokumu-template.md`) writes for this employer. Set on those
     * two renders alone, each with its own numbers, and computed here rather
     * than left to the model: what bounds a document is an age, and an age is
     * arithmetic.
     */
    bullets?: { min: number; max: number };
  }[];
  projects: {
    id: string;
    name: string;
    employerId: string | null;
    summary: string | null;
    summaryJa: string | null;
    startedOn: string | null;
    endedOn: string | null;
  }[];
  /**
   * Does the record hold work that belongs to no employer?
   *
   * A fact filed to no employer, or a project belonging to none. Read by
   * `src/render/chapters.ts` alone, and it decides whether a career story is
   * planned with a chapter for work done outside employment. Keyed off the
   * FACTS as well as the projects because the first story generated had six
   * facts about a personal project and no project row to hang them on, and the
   * register's rule against citing an unfiled fact under an employer had
   * nowhere to send them (`docs/06`, 2026-09-13).
   */
  workOutsideEmployment: boolean;
  /**
   * `profiles.desired_role_note`, in the author's own words — the seed for the
   * 履歴書's 本人希望欄 (`docs/04` §4). Null when the author has stated nothing,
   * which is the ordinary case and has a conventional answer of its own.
   *
   * It is not a fact and never becomes one: it is a preference the author
   * typed, so a block written from it carries no `factIds`, exactly as a row
   * copied from the employer list does.
   */
  desiredRoleNote: string | null;
  /**
   * The gaps in the 履歴書's 学歴・職歴 chronology, for the two career stories
   * alone and empty on every other render (issue #117, review §5 G4).
   *
   * A Japanese interviewer's first question about a gap is 「この5か月は何を
   * していましたか」, and a story whose routing table cannot ask it leaves the
   * author to meet it cold. The gaps are the 履歴書's — computed over the rows
   * it prints — because that is the table the interviewer is holding. An
   * explained gap is still sent, with the author's ※ note: it is still asked
   * about, and the note is the answer to start from. The note is the author's
   * own words, not a fact, and carries no fact id.
   */
  careerGaps: { from: string; to: string; months: number; explanation: string | null }[];
  /**
   * 学歴 as rows rather than as prose, for the same reason `employers` is a
   * list: the institution, the dates and the OUTCOME are data. An outcome
   * inferred from the wording of a fact is a misrepresentation, not a
   * formatting slip (`docs/04` §3.8).
   */
  educations: {
    id: string;
    institution: string;
    faculty: string | null;
    /** A school abroad's country, in Japanese. Set on the Japanese renders alone; null for a school in Japan. */
    countryJa?: string | null;
    degree: string | null;
    fieldOfStudy: string | null;
    /** Null when the record holds only the month the course finished. */
    startedOn: string | null;
    endedOn: string | null;
    outcome: "graduated" | "completed" | "withdrawn" | "expected";
    /**
     * The rung. It decides whether the row belongs in a given document — it is
     * never written into the row. Null on a row entered before the column
     * existed; such a row is printed rather than dropped.
     */
    level: "secondary_lower" | "secondary_upper" | "vocational" | "tertiary" | "postgraduate" | null;
  }[];
  /**
   * 免許・資格. Without this list a certification could reach a render only as
   * whatever a fact happened to say about it, which is how fourteen of them
   * became one sentence and then left the document entirely (`docs/06`,
   * 2026-09-06).
   */
  certifications: {
    id: string;
    name: string;
    issuingOrganization: string;
    issuedOn: string | null;
    expiresOn: string | null;
    /** `certifications.kind`. Null is an unclassified row, which prints as a technical one. */
    kind: "technical" | "language" | "other" | null;
    technologies: string[];
  }[];
  /**
   * The author's curated skills, in their groups and order (S9). `null` means
   * nothing is curated, or this render has no skills section, and the register
   * falls back to listing what the facts name. An empty list is a curation
   * that leaves this render nothing it may name, and the section is omitted:
   * a skill no fact given to this render states is not written, however it was
   * chosen (`docs/06`, 2026-09-13).
   */
  curatedSkills: { name: string; nameJa: string | null; skills: string[] }[] | null;
  /**
   * Every spelling of every client the author has not cleared to be named,
   * across all their projects (`src/render/client-names.ts`, issue #177). The
   * prompt names them as never to be written, and a finished document that
   * writes one is refused. Absent is none.
   */
  unnamedClients?: string[];
  /**
   * The author's skills curation, for the English résumé's Technologies lines
   * alone (`withResumeTechnologies`). The résumé prints its Skills block from
   * the record, so it never has `curatedSkills`; this carries the curation to
   * the filter without putting it in the prompt.
   */
  stackCuration?: { name: string; nameJa: string | null; skills: string[] }[] | null;
  /**
   * With nothing curated, the skills a render with a skills section may name:
   * the best-evidenced of what its facts and certifications name, each once
   * and no more than `AUTO_SKILL_CAP` (`~/shared/skills`). The register groups
   * them; it names nothing else. Absent or null on a curated render and on one
   * with no skills section.
   */
  skillShortlist?: string[] | null;
  /**
   * The job a tailored résumé is written toward (issue #57), as the author
   * pasted it. `null` for a main document, which is tailored to nothing.
   *
   * It decides what the document leads with and what it leaves out. It is
   * never a source of facts: a skill the posting asks for and no fact states is
   * not written, exactly as a skill no fact states is not written anywhere.
   */
  jobDescription: string | null;
  /**
   * What the application a tailored document belongs to knows beyond its
   * posting (`docs/06`, 2026-10-26): the company, the position and the key
   * requirements the author confirmed, and the author's two notes for a
   * tailored 履歴書. Absent or `null` on a main document. The company is named here so
   * the checks can find it in a cell, and the 履歴書's prompt never asks the
   * model to write it: the cell says 貴社.
   *
   * None of it is a fact. The notes are the author's words, as
   * `desiredRoleNote` is; the rest is somebody else's posting, read.
   */
  application?: {
    company: string;
    position: string;
    requirements: string[];
    motivationNote: string | null;
    kibouNote: string | null;
  } | null;
  /**
   * Set only on one call of a career story written in parts
   * (`writeStoryRound`, `src/model/generate.ts`). `chapters` are the keys
   * this call writes, in plan order; `characters` is about how long its prose
   * chapters run together; `written` is the story so far, given to the call
   * that writes the chapters of no employer and to the one that writes the two
   * closing tables. A whole story in one call ran past the
   * output limit on a real record (`docs/06`, 2026-11-04).
   */
  part?: StoryPart;
  /**
   * A career story's chapters written by the steps of this run before this
   * one, read back off the proposal row. `generateRender` writes the next
   * round onto them (`writeStoryRound`, `src/model/generate.ts`).
   */
  storySoFar?: RenderContent;
}

/** One call's share of a career story. See `RenderSpec.part`. */
export interface StoryPart {
  chapters: string[];
  characters: number | null;
  written: RenderContent | null;
}

/**
 * What was read from a pasted job posting (issue #73). It describes a job,
 * never the author: it is proposed on a confirmation step and is not a fact.
 * An empty string or an empty list is "the text does not say".
 */
export interface PostingReading {
  company: string;
  position: string;
  requirements: string[];
}

/** What quick capture asks about a claim when the text does not say it (`docs/09` Flow 6). */
export type CaptureQuestion = "when" | "employer" | "change" | "proof";

/**
 * One claim split out of what the author typed (issue #95). A proposal they
 * confirm or correct before it is saved: no quote, no grade, no disclosure.
 */
export interface CapturedClaim {
  /** Stored plainly, as an imported claim is. */
  claim: string;
  /** `YYYY-MM` when the text says when; `null` when it does not. */
  month: string | null;
  /** An id from `CaptureContext.employers`, or `null`. Never both this and `projectId`. */
  employerId: string | null;
  /** An id from `CaptureContext.projects`, or `null`. */
  projectId: string | null;
  technologies: string[];
  /** What the screen asks for, because the text does not say it. */
  missing: CaptureQuestion[];
}

/** What a captured claim may be filed under, and the month "last month" is read against. */
export interface CaptureContext {
  /** `YYYY-MM`. */
  today: string;
  employers: { id: string; name: string }[];
  projects: { id: string; name: string }[];
}

/**
 * One line the résumé's bound refused, as the rewrite is asked for it. `facts`
 * are the ones the line cites, so the rewrite is written from what the line
 * was, and can drop a fact but never add one.
 */
export interface LineToShorten {
  id: string;
  /** `context` is the one sentence that opens an employer's section, before its bullets. */
  kind: "bullet" | "context" | "summary";
  text: string;
  limit: string;
  facts: { id: string; claim: string; restricted: boolean }[];
}

/**
 * Generation's counterpart to `ExtractionContext`, and what grading,
 * explaining, reading a posting and capturing report through too. It carries one field and is optional — this
 * is a reporting channel, not a capability of its own.
 */
export interface GenerationContext {
  onUsage?: (usage: ModelUsage) => void;
  /** A part of a career story written again for the defect named, by its chapter keys (`writeStoryRound`). */
  onStoryPartRetried?: (chapters: readonly string[], defect: string) => void;
}

export interface ModelSeam {
  extractFacts(sourceText: string, ctx: ExtractionContext): Promise<CandidateFact[]>;
  /**
   * A document, or for a career story the next round of it: what comes back
   * is the story so far until every chapter of its plan is written.
   */
  generateRender(
    facts: RenderFact[],
    spec: RenderSpec,
    ctx?: GenerationContext,
  ): Promise<RenderContent>;
  /**
   * Grades facts that were extracted before the importer graded them. One
   * grade per fact it was given, keyed by id; a fact it returns nothing for is
   * the caller's to keep and flag.
   */
  gradeFacts(facts: GradableFact[], ctx?: GenerationContext): Promise<Map<string, FactGrade>>;
  /**
   * Why a fact is flagged, in plain words. Called only when the author presses
   * `Explain this`, never on a list read.
   */
  explainFlag(flag: FlagToExplain, ctx?: GenerationContext): Promise<string>;
  /**
   * The company, the position and the key requirements a pasted posting
   * states. Called only when the author presses `Read it`; what it returns is
   * a proposal to check and is stored nowhere by this call.
   */
  readPosting(jobDescription: string, ctx?: GenerationContext): Promise<PostingReading>;
  /**
   * The claims a typed sentence or two makes, each worded plainly, with the
   * month and the employer or project the text names and what it leaves out.
   * Called only when the author presses `Read it` on Quick capture; what it
   * returns is a proposal to confirm and is stored nowhere by this call.
   */
  captureClaims(text: string, context: CaptureContext, ctx?: GenerationContext): Promise<CapturedClaim[]>;
  /**
   * An English résumé's lines over their bound, written again from the facts
   * they cite, keyed by block id. A call of its own, not part of
   * `generateRender`, so a generation run gives it a step of its own
   * (`docs/06`, 2026-11-04).
   */
  shortenResumeLines(lines: LineToShorten[], ctx?: GenerationContext): Promise<Map<string, string>>;
}

/** Thrown when the provider is unreachable or answers unusably. Always retryable. */
export class ModelUnavailableError extends Error {
  /** A status code or short label. NEVER a provider response body. */
  readonly detail?: unknown;

  constructor(message: string, detail?: unknown) {
    super(message);
    this.name = "ModelUnavailableError";
    this.detail = detail;
  }
}

/**
 * Said to the member wherever a model call fails for want of credits. Plain
 * words, no provider name, and it promises nothing the member has to wait on
 * us for: the owner tops up, or the next month's credits arrive (`docs/06`,
 * 2026-10-24).
 */
export const CREDITS_EXHAUSTED_MESSAGE =
  "Generation is paused: the model service has run out of credits. It resumes once credits are topped up or next month's credits arrive. Nothing was lost; try again then.";

/**
 * The provider refused because the organisation has no credits left. A kind of
 * {@link ModelUnavailableError}, so every place that already treats an
 * unavailable model as retryable keeps doing so; the ones that tell the member
 * why look for this subclass first.
 */
export class ModelCreditsExhaustedError extends ModelUnavailableError {
  constructor() {
    super(CREDITS_EXHAUSTED_MESSAGE, 400);
    this.name = "ModelCreditsExhaustedError";
  }
}
