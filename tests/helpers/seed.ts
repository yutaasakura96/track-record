/**
 * Seed data. Every value here is INVENTED — `CLAUDE.md` forbids sampling from
 * the author's real documents, and a fixture carrying a real client name would
 * be committed to a public repository forever.
 */
import { env } from "cloudflare:test";
import { createDb } from "~/server/db/client";
import { eq, inArray } from "drizzle-orm";
import { applicationDocuments, applicationSteps, applications, factFlags, facts, renders, users } from "~/server/db/schema";
import type { Bindings } from "~/server/env";
import type { Client, SeededUser } from "./harness";

const bindings = env as unknown as Bindings;

let counter = 0;

export const AUTHOR_EMAIL = "author@example.invalid";
export const SECOND_EMAIL = "second@example.invalid";

export async function seedUser(email = AUTHOR_EMAIL): Promise<SeededUser> {
  const db = createDb(bindings.DATABASE_URL);
  const id = `usr_test_${++counter}_${Math.trunc(Math.random() * 1e9)}`;
  const unique = `${id}.${email}`;
  const user = { id, email: unique, name: "Test Author" };
  await db.insert(users).values({ ...user, emailVerified: true });
  return user;
}

/**
 * A seeded user's email must be on the allowlist for the session middleware to
 * admit it, and must be unique for the users table. This gives both.
 */
export async function seedAllowedUser(base = AUTHOR_EMAIL): Promise<SeededUser> {
  const db = createDb(bindings.DATABASE_URL);
  const id = `usr_test_${++counter}_${Math.trunc(Math.random() * 1e9)}`;
  await db.insert(users).values({
    id,
    email: `${id}@example.invalid`,
    name: "Test Author",
    emailVerified: true,
  });
  // The session's email is what the allowlist is checked against.
  return { id, email: base, name: "Test Author" };
}

/**
 * Puts an import's facts back in the state every fact arrived in before issue
 * #57: a candidate, Generated, graded by nobody, with no flags. The 2026-09-04
 * record and every import before automatic acceptance are in this state, and it
 * is what `POST /api/facts/sort` and the one-at-a-time review still act on.
 */
export async function asCandidates(importId: string): Promise<void> {
  const db = createDb(bindings.DATABASE_URL);
  const ofImport = db.select({ id: facts.id }).from(facts).where(eq(facts.sourceDocumentVersionId, importId));
  await db.batch([
    db.delete(factFlags).where(inArray(factFlags.factId, ofImport)),
    db
      .update(facts)
      .set({ status: "candidate", provenance: "generated", autoAcceptedAt: null, gradedAt: null, resolvedAt: null })
      .where(eq(facts.sourceDocumentVersionId, importId)),
  ]);
}

/**
 * A tailored résumé as migrations 0017 and 0019 leave one: inside an
 * application at Not applied that holds its job description, and listed as a
 * document of it. The ones made before an application could write its own
 * résumé are exactly these rows.
 */
export async function seedTailoredResume(
  user: SeededUser,
  label = "Kestrel, platform engineer",
  jobDescription = "Platform engineer. You will run the batch platform for a logistics marketplace.",
): Promise<{ id: string; applicationId: string }> {
  const db = createDb(bindings.DATABASE_URL);
  const suffix = `test_${++counter}_${Math.trunc(Math.random() * 1e9)}`;
  const id = `rnd_${suffix}`;
  const applicationId = `app_${suffix}`;
  await db.batch([
    db.insert(applications).values({ id: applicationId, userId: user.id, company: label, position: "", jobDescription }),
    db.insert(applicationSteps).values({
      id: `aps_${suffix}`,
      userId: user.id,
      applicationId,
      status: "not_applied",
      happenedOn: "2026-10-08",
    }),
    db.insert(renders).values({ id, userId: user.id, kind: "english_resume", label, jobDescription, applicationId }),
    db.insert(applicationDocuments).values({ id: `apd_${suffix}`, userId: user.id, applicationId, renderId: id }),
  ]);
  return { id, applicationId };
}

export const PROFILE_FIXTURE = {
  familyNameKanji: "青木",
  givenNameKanji: "陽介",
  familyNameKana: "あおき",
  givenNameKana: "ようすけ",
  nameLatin: "Yosuke Aoki",
  dateOfBirth: "1994-11-01",
  gender: null,
  phone: "080-0000-1234",
  email: "yosuke@example.invalid",
  postalCode: "150-0001",
  address: "東京都渋谷区神宮前0-0-0",
  addressKana: "とうきょうと しぶやく じんぐうまえ",
  contactSameAsAddress: true,
};

export const EMPLOYER_FIXTURE = {
  nameJa: "株式会社アオゾラ物流",
  nameLatin: "Aozora Logistics K.K.",
  city: "Tokyo",
  industryJa: "運輸業",
  businessDescription: "中堅の国内向け物流事業者。",
  businessLineJa: "中堅の国内向け物流事業者。",
  capitalYen: 50_000_000,
  headcount: 320,
  employmentType: "full_time" as const,
  startedOn: "2022-04-01",
  endedOn: "2024-09-01",
  leavingReasonJa: "一身上の都合により",
};

export const ROLE_FIXTURE = {
  titleLatin: "Backend Engineer",
  titleJa: "バックエンドエンジニア",
  shokushuJa: "システムエンジニア",
  startedOn: "2022-04-01",
  endedOn: "2023-09-01",
};

/**
 * A job an English résumé can head: the employer, which carries a city, and one
 * titled role under it. Generation refuses a job without both (`docs/06`,
 * 2026-10-22). Returns the employer's id.
 */
export async function postJob(client: Client, employer: Partial<typeof EMPLOYER_FIXTURE> = {}): Promise<string> {
  const { id } = (await (await client.post("/api/employers", { ...EMPLOYER_FIXTURE, ...employer })).json()) as { id: string };
  await client.post("/api/roles", { ...ROLE_FIXTURE, employerId: id });
  return id;
}

export const EDUCATION_FIXTURE = {
  institution: "Midorikawa Institute of Technology",
  institutionJa: "緑川工科大学",
  faculty: "情報工学部",
  degree: "B.Eng.",
  fieldOfStudy: "Information Engineering",
  startedOn: "2013-04-01",
  endedOn: "2017-03-01",
  outcome: "graduated" as const,
  level: "tertiary" as const,
};

export const CERTIFICATION_FIXTURE = {
  name: "Applied Information Technology Engineer",
  nameJa: "応用情報技術者試験",
  issuingOrganization: "情報処理推進機構",
  issuedOn: "2019-06-01",
  kind: "technical" as const,
  technologies: ["SQL"],
};

/** An invented case study, in the shape the author's are written in. */
export const CASE_STUDY = `# Aozora nightly batch

The nightly settlement batch had grown to six hours and was regularly
overrunning into the business day.

We replaced the row-by-row settlement loop with a set-based rewrite and moved
scheduling onto Airflow. Nightly batch runtime fell from 6 hours to 90 minutes.

A second pass added partition pruning on the ledger table. Query planning time
dropped noticeably, though we never measured it precisely.

Contact for the vendor escalation path was ops-lead@vendor.example.invalid.
`;

export const uploadForm = (text: string, filename = "aozora-batch.md") => {
  const form = new FormData();
  form.set("file", new File([text], filename, { type: "text/markdown" }));
  return form;
};
