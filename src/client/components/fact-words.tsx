/**
 * What a fact's two settings mean for the author, said in one place (issue #214).
 *
 * The domain model's names stay in code, the schema, the API, the MCP tools
 * and `docs/`: Provenance (Measured, Attested, Generated) and Disclosure
 * (Public, Restricted, Private), as `CONTEXT.md` defines them. The screens say
 * what those mean: whether the fact will appear in a document, and how
 * carefully it must be worded. `CONTEXT.md` carries the same mapping.
 */
import type { Fact } from "../api";

/** The one plain status a fact has, from both of its settings. */
export type FactStatus = "public" | "restricted" | "not_confirmed" | "private";

export function factStatus(fact: Pick<Fact, "provenance" | "disclosure">): FactStatus {
  // Either keeps a fact out of every document (`docs/04` §3.4); Private is said
  // first because it is the author's own choice.
  if (fact.disclosure === "private") return "private";
  if (fact.provenance === "generated") return "not_confirmed";
  if (fact.disclosure === "restricted") return "restricted";
  return "public";
}

export const FACT_STATUS: Record<FactStatus, string> = {
  public: "In your documents",
  restricted: "In your documents, client unnamed",
  not_confirmed: "Kept out: not confirmed",
  private: "Kept out: private",
};

/** Whether a fact with this status can be printed at all. */
export const printable = (status: FactStatus) => status === "public" || status === "restricted";

/** "Who may read it?", for Disclosure. */
export const DISCLOSURE_CHOICES: { value: Fact["disclosure"]; label: string; note: string }[] = [
  { value: "public", label: "Anyone", note: "It can go into any document, as written." },
  {
    value: "restricted",
    label: "Employers, with the client unnamed",
    note: "It goes into documents in general terms, naming no client or internal system.",
  },
  { value: "private", label: "Only me", note: "It stays in your record and never goes into a document." },
];

/** "Is this stated in the source?", for Provenance. */
export const PROVENANCE_CHOICES: { value: Fact["provenance"]; label: string; note: string }[] = [
  { value: "measured", label: "Yes, with a number", note: "The passage states the figure." },
  { value: "attested", label: "Yes, without a number", note: "True and yours, with no figure behind it." },
  {
    value: "generated",
    label: "No, it was inferred",
    note: "The importer read it between the lines. It stays out of every document until you change this.",
  },
];

/** "Backed by a number": the one Provenance value worth a badge of its own. */
export const BACKED_BY_A_NUMBER = "Backed by a number";

/** A fact's one line wherever it is listed: whether it will print, in words. */
export function statusLine(fact: Pick<Fact, "status" | "provenance" | "disclosure">): string {
  if (fact.status === "rejected") return "Rejected: never used";
  if (fact.status === "candidate") return "To review";
  const status = FACT_STATUS[factStatus(fact)];
  return fact.provenance === "measured" && printable(factStatus(fact)) ? `${status} · ${BACKED_BY_A_NUMBER}` : status;
}
